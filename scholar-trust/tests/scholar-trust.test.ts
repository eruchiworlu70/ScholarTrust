import { describe, expect, it } from "vitest";

// Mock chain state
let mockChain = {
  blockHeight: 10,
  scholarships: new Map(),
  applications: new Map(),
  userApplications: new Map(),
  scholarshipApplications: new Map(),
  disbursements: new Map(),
  scholarshipCounter: 0,
  applicationCounter: 0
};

// Mock contract functions
const mockContract = {
  createScholarship: (name: string, description: string, amount: number, criteria: string, deadline: number, sender: string) => {
    if (amount <= 0) return { error: "ERR_INVALID_AMOUNT" };
    if (deadline <= mockChain.blockHeight) return { error: "ERR_INVALID_AMOUNT" };
    
    const scholarshipId = ++mockChain.scholarshipCounter;
    mockChain.scholarships.set(scholarshipId, {
      name,
      description,
      amount,
      totalFunding: 0,
      remainingFunds: 0,
      donor: sender,
      criteria,
      deadline,
      status: "open",
      createdAt: mockChain.blockHeight
    });
    
    mockChain.scholarshipApplications.set(scholarshipId, { applicationCount: 0 });
    return { ok: scholarshipId };
  },

  fundScholarship: (scholarshipId: number, fundingAmount: number, sender: string) => {
    const scholarship = mockChain.scholarships.get(scholarshipId);
    if (!scholarship) return { error: "ERR_SCHOLARSHIP_NOT_FOUND" };
    if (fundingAmount <= 0) return { error: "ERR_INVALID_AMOUNT" };
    if (scholarship.status !== "open") return { error: "ERR_SCHOLARSHIP_CLOSED" };
    
    scholarship.totalFunding += fundingAmount;
    scholarship.remainingFunds += fundingAmount;
    return { ok: true };
  },

  applyForScholarship: (scholarshipId: number, studentName: string, email: string, academicInfo: string, financialNeed: string, sender: string) => {
    const scholarship = mockChain.scholarships.get(scholarshipId);
    if (!scholarship) return { error: "ERR_SCHOLARSHIP_NOT_FOUND" };
    if (scholarship.status !== "open") return { error: "ERR_SCHOLARSHIP_CLOSED" };
    if (mockChain.blockHeight >= scholarship.deadline) return { error: "ERR_SCHOLARSHIP_CLOSED" };
    
    const userAppKey = `${sender}-${scholarshipId}`;
    if (mockChain.userApplications.has(userAppKey)) return { error: "ERR_ALREADY_APPLIED" };
    
    const applicationId = ++mockChain.applicationCounter;
    mockChain.applications.set(applicationId, {
      scholarshipId,
      applicant: sender,
      studentName,
      studentEmail: email,
      academicInfo,
      financialNeed,
      status: "pending",
      submittedAt: mockChain.blockHeight,
      reviewedAt: null
    });
    
    mockChain.userApplications.set(userAppKey, { applicationId });
    
    const appStats = mockChain.scholarshipApplications.get(scholarshipId);
    if (appStats) {
      appStats.applicationCount++;
    }
    
    return { ok: applicationId };
  },

  reviewApplication: (applicationId: number, decision: string, sender: string) => {
    const application = mockChain.applications.get(applicationId);
    if (!application) return { error: "ERR_APPLICATION_NOT_FOUND" };
    
    const scholarship = mockChain.scholarships.get(application.scholarshipId);
    if (!scholarship) return { error: "ERR_SCHOLARSHIP_NOT_FOUND" };
    if (scholarship.donor !== sender) return { error: "ERR_UNAUTHORIZED" };
    if (application.status !== "pending") return { error: "ERR_INVALID_STATUS" };
    if (decision !== "approved" && decision !== "rejected") return { error: "ERR_INVALID_STATUS" };
    
    application.status = decision;
    application.reviewedAt = mockChain.blockHeight;
    return { ok: true };
  },

  distributeScholarship: (applicationId: number, sender: string) => {
    const application = mockChain.applications.get(applicationId);
    if (!application) return { error: "ERR_APPLICATION_NOT_FOUND" };
    
    const scholarship = mockChain.scholarships.get(application.scholarshipId);
    if (!scholarship) return { error: "ERR_SCHOLARSHIP_NOT_FOUND" };
    if (scholarship.donor !== sender) return { error: "ERR_UNAUTHORIZED" };
    if (application.status !== "approved") return { error: "ERR_INVALID_STATUS" };
    if (scholarship.remainingFunds < scholarship.amount) return { error: "ERR_INSUFFICIENT_FUNDS" };
    
    scholarship.remainingFunds -= scholarship.amount;
    
    mockChain.disbursements.set(mockChain.blockHeight, {
      scholarshipId: application.scholarshipId,
      recipient: application.applicant,
      amount: scholarship.amount,
      disbursedAt: mockChain.blockHeight,
      transactionHash: "0x00"
    });
    
    return { ok: true };
  },

  getScholarship: (scholarshipId: number) => {
    const scholarship = mockChain.scholarships.get(scholarshipId);
    return scholarship ? { some: scholarship } : { none: null };
  },

  getApplication: (applicationId: number) => {
    const application = mockChain.applications.get(applicationId);
    return application ? { some: application } : { none: null };
  },

  getFundingTransparency: (scholarshipId: number) => {
    const scholarship = mockChain.scholarships.get(scholarshipId);
    if (!scholarship) return { none: null };
    
    return {
      some: {
        totalFunding: scholarship.totalFunding,
        remainingFunds: scholarship.remainingFunds,
        allocatedAmount: scholarship.amount,
        fundingRatio: scholarship.amount > 0 ? Math.floor((scholarship.totalFunding * 100) / scholarship.amount) : 0
      }
    };
  }
};

describe("Scholarship Contract Tests", () => {
  
  describe("Scholarship Creation", () => {
    it("should create a scholarship successfully", () => {
      const result = mockContract.createScholarship(
        "Computer Science Merit Award",
        "Award for outstanding CS students",
        1000000,
        "GPA > 3.5, CS major",
        100,
        "donor1"
      );
      
      expect(result.ok).toBe(1);
      
      const scholarship = mockContract.getScholarship(1);
      expect(scholarship.some).toBeDefined();
      expect(scholarship.some.name).toBe("Computer Science Merit Award");
      expect(scholarship.some.amount).toBe(1000000);
      expect(scholarship.some.status).toBe("open");
      expect(scholarship.some.totalFunding).toBe(0);
    });

    it("should fail with invalid amount", () => {
      const result = mockContract.createScholarship(
        "Invalid Scholarship",
        "Test scholarship",
        0,
        "Test criteria",
        100,
        "donor1"
      );
      
      expect(result.error).toBe("ERR_INVALID_AMOUNT");
    });

    it("should fail with past deadline", () => {
      const result = mockContract.createScholarship(
        "Past Deadline Scholarship",
        "Test scholarship",
        1000000,
        "Test criteria",
        5, // Past deadline
        "donor1"
      );
      
      expect(result.error).toBe("ERR_INVALID_AMOUNT");
    });
  });

  describe("Scholarship Funding", () => {
    it("should fund a scholarship successfully", () => {
      // Create scholarship first
      mockContract.createScholarship(
        "Engineering Scholarship",
        "For engineering students",
        2000000,
        "Engineering major",
        200,
        "donor1"
      );
      
      const result = mockContract.fundScholarship(2, 1000000, "funder1");
      expect(result.ok).toBe(true);
      
      const scholarship = mockContract.getScholarship(2);
      expect(scholarship.some.totalFunding).toBe(1000000);
      expect(scholarship.some.remainingFunds).toBe(1000000);
    });

    it("should fail funding non-existent scholarship", () => {
      const result = mockContract.fundScholarship(999, 1000000, "funder1");
      expect(result.error).toBe("ERR_SCHOLARSHIP_NOT_FOUND");
    });

    it("should fail with invalid funding amount", () => {
      mockContract.createScholarship(
        "Test Scholarship",
        "Test",
        1000000,
        "Test criteria",
        200,
        "donor1"
      );
      
      const result = mockContract.fundScholarship(3, 0, "funder1");
      expect(result.error).toBe("ERR_INVALID_AMOUNT");
    });
  });

  describe("Scholarship Applications", () => {
    it("should allow student to apply for scholarship", () => {
      // Create and fund scholarship
      mockContract.createScholarship(
        "Math Scholarship",
        "For math students",
        1500000,
        "Math major, GPA > 3.0",
        150,
        "donor1"
      );
      mockContract.fundScholarship(4, 1500000, "donor1");
      
      const result = mockContract.applyForScholarship(
        4,
        "John Doe",
        "john@example.com",
        "Mathematics major, GPA 3.8, Dean's List",
        "Need funding for tuition and books",
        "student1"
      );
      
      expect(result.ok).toBe(1);
      
      const application = mockContract.getApplication(1);
      expect(application.some).toBeDefined();
      expect(application.some.scholarshipId).toBe(4);
      expect(application.some.studentName).toBe("John Doe");
      expect(application.some.status).toBe("pending");
    });

    it("should prevent duplicate applications", () => {
      // Apply once (using existing scholarship from previous test)
      mockContract.applyForScholarship(
        4,
        "Jane Smith",
        "jane@example.com",
        "Math major, GPA 3.9",
        "Financial need",
        "student2"
      );
      
      // Try to apply again
      const result = mockContract.applyForScholarship(
        4,
        "Jane Smith Updated",
        "jane@example.com",
        "Updated info",
        "Still need funding",
        "student2"
      );
      
      expect(result.error).toBe("ERR_ALREADY_APPLIED");
    });

    it("should fail applying to non-existent scholarship", () => {
      const result = mockContract.applyForScholarship(
        999,
        "Test Student",
        "test@example.com",
        "Test info",
        "Test need",
        "student3"
      );
      
      expect(result.error).toBe("ERR_SCHOLARSHIP_NOT_FOUND");
    });
  });

  describe("Application Review", () => {
    it("should allow donor to approve application", () => {
      // Create scholarship, fund it, and apply
      mockContract.createScholarship(
        "Physics Scholarship",
        "For physics students",
        1200000,
        "Physics major",
        180,
        "donor2"
      );
      mockContract.fundScholarship(5, 1200000, "donor2");
      mockContract.applyForScholarship(
        5,
        "Alice Johnson",
        "alice@example.com",
        "Physics major, excellent grades",
        "Need support for research",
        "student3"
      );
      
      const result = mockContract.reviewApplication(3, "approved", "donor2");
      expect(result.ok).toBe(true);
      
      const application = mockContract.getApplication(3);
      expect(application.some.status).toBe("approved");
      expect(application.some.reviewedAt).toBe(mockChain.blockHeight);
    });

    it("should allow donor to reject application", () => {
      // Apply for the same scholarship
      mockContract.applyForScholarship(
        5,
        "Bob Wilson",
        "bob@example.com",
        "Physics student",
        "Need funding",
        "student4"
      );
      
      const result = mockContract.reviewApplication(4, "rejected", "donor2");
      expect(result.ok).toBe(true);
      
      const application = mockContract.getApplication(4);
      expect(application.some.status).toBe("rejected");
    });

    it("should fail unauthorized review", () => {
      const result = mockContract.reviewApplication(3, "approved", "unauthorized");
      expect(result.error).toBe("ERR_UNAUTHORIZED");
    });

    it("should fail invalid decision", () => {
      const result = mockContract.reviewApplication(4, "invalid", "donor2");
      expect(result.error).toBe("ERR_INVALID_STATUS");
    });
  });

  describe("Scholarship Distribution", () => {
    it("should distribute funds to approved applicant", () => {
      const result = mockContract.distributeScholarship(3, "donor2");
      expect(result.ok).toBe(true);
      
      const scholarship = mockContract.getScholarship(5);
      expect(scholarship.some.remainingFunds).toBe(0); // 1200000 - 1200000
    });

    it("should fail distribution to non-approved application", () => {
      const result = mockContract.distributeScholarship(4, "donor2");
      expect(result.error).toBe("ERR_INVALID_STATUS");
    });

    it("should fail unauthorized distribution", () => {
      const result = mockContract.distributeScholarship(3, "unauthorized");
      expect(result.error).toBe("ERR_UNAUTHORIZED");
    });
  });

  describe("Funding Transparency", () => {
    it("should return correct funding transparency data", () => {
      // Create and partially fund scholarship
      mockContract.createScholarship(
        "Transparency Test",
        "Testing transparency",
        2000000,
        "Test criteria",
        200,
        "donor3"
      );
      mockContract.fundScholarship(6, 1000000, "funder1");
      
      const result = mockContract.getFundingTransparency(6);
      expect(result.some).toBeDefined();
      expect(result.some.totalFunding).toBe(1000000);
      expect(result.some.remainingFunds).toBe(1000000);
      expect(result.some.allocatedAmount).toBe(2000000);
      expect(result.some.fundingRatio).toBe(50); // 50% funded
    });

    it("should return none for non-existent scholarship", () => {
      const result = mockContract.getFundingTransparency(999);
      expect(result.none).toBe(null);
    });
  });

  describe("Edge Cases", () => {
    it("should handle multiple funders for same scholarship", () => {
      mockContract.createScholarship(
        "Multi-Funder Scholarship",
        "Testing multiple funders",
        3000000,
        "Test criteria",
        250,
        "donor4"
      );
      
      mockContract.fundScholarship(7, 1000000, "funder1");
      mockContract.fundScholarship(7, 1500000, "funder2");
      mockContract.fundScholarship(7, 500000, "funder3");
      
      const scholarship = mockContract.getScholarship(7);
      expect(scholarship.some.totalFunding).toBe(3000000);
      expect(scholarship.some.remainingFunds).toBe(3000000);
      
      const transparency = mockContract.getFundingTransparency(7);
      expect(transparency.some.fundingRatio).toBe(100); // 100% funded
    });

    it("should handle scholarship with zero initial funding", () => {
      mockContract.createScholarship(
        "Zero Funding Test",
        "Testing zero funding",
        1000000,
        "Test criteria",
        300,
        "donor5"
      );
      
      const scholarship = mockContract.getScholarship(8);
      expect(scholarship.some.totalFunding).toBe(0);
      expect(scholarship.some.remainingFunds).toBe(0);
      
      const transparency = mockContract.getFundingTransparency(8);
      expect(transparency.some.fundingRatio).toBe(0);
    });
  });
});