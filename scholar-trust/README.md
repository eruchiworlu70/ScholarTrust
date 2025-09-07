# Transparent Scholarship Funding Platform

A blockchain-based scholarship management system built on Stacks, providing full transparency in funding, applications, and distributions.

## Overview

The Transparent Scholarship Funding Platform enables donors to create scholarships, students to apply for funding, and provides complete transparency throughout the entire process. Built with Clarity smart contracts, all transactions and decisions are recorded on the blockchain for maximum accountability.

## Features

### 🎓 For Donors
- **Create Scholarships**: Set up scholarships with custom criteria, amounts, and deadlines
- **Fund Scholarships**: Contribute STX tokens to scholarship pools
- **Review Applications**: Approve or reject student applications
- **Distribute Funds**: Send scholarship funds directly to approved recipients
- **Track Impact**: Monitor funding utilization and recipient outcomes

### 📚 For Students
- **Browse Scholarships**: View available scholarships with detailed criteria
- **Submit Applications**: Apply with academic information and financial need details
- **Track Status**: Monitor application progress and decisions
- **Receive Funds**: Get scholarship funds directly to their wallet

### 🔍 For Everyone
- **Full Transparency**: All funding, applications, and distributions are publicly auditable
- **Real-time Tracking**: Monitor scholarship funding progress and utilization
- **Immutable Records**: All decisions and transactions are permanently recorded
- **No Middlemen**: Direct peer-to-peer scholarship funding

## Smart Contract Architecture

### Core Functions

#### Public Functions
- `create-scholarship`: Create a new scholarship opportunity
- `fund-scholarship`: Add funding to existing scholarships
- `apply-for-scholarship`: Submit scholarship applications
- `review-application`: Review and approve/reject applications
- `distribute-scholarship`: Send funds to approved recipients
- `close-scholarship`: Close scholarship to new applications

#### Read-Only Functions
- `get-scholarship`: Retrieve scholarship details
- `get-application`: View application information
- `get-funding-transparency`: Check funding status and utilization
- `has-applied`: Check if user has applied for specific scholarship
- `get-scholarship-count`: Total number of scholarships created

### Data Structure

```clarity
;; Scholarship Structure
{
  name: string-ascii,
  description: string-ascii,
  amount: uint,
  total-funding: uint,
  remaining-funds: uint,
  donor: principal,
  criteria: string-ascii,
  deadline: uint,
  status: "open" | "closed" | "distributed",
  created-at: uint
}

;; Application Structure
{
  scholarship-id: uint,
  applicant: principal,
  student-name: string-ascii,
  student-email: string-ascii,
  academic-info: string-ascii,
  financial-need: string-ascii,
  status: "pending" | "approved" | "rejected",
  submitted-at: uint,
  reviewed-at: optional uint
}
```

## Getting Started

### Prerequisites
- [Clarinet](https://github.com/hirosystems/clarinet) - Stacks development environment
- [Node.js](https://nodejs.org/) - For running tests
- [Vitest](https://vitest.dev/) - Testing framework

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/transparent-scholarship-platform
cd transparent-scholarship-platform
```

2. Install dependencies:
```bash
npm install
```

3. Initialize Clarinet project:
```bash
clarinet new scholarship-platform
```

4. Deploy the contract:
```bash
clarinet deploy
```

### Running Tests

Run the comprehensive test suite:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

## Usage Examples

### Creating a Scholarship

```clarity
(contract-call? .scholarship-allocation create-scholarship 
  "Computer Science Excellence Award"
  "Merit-based scholarship for outstanding CS students"
  u2000000  ;; 2 STX
  "GPA >= 3.5, Computer Science major, demonstrated leadership"
  u1000)    ;; Block height deadline
```

### Funding a Scholarship

```clarity
(contract-call? .scholarship-allocation fund-scholarship 
  u1         ;; Scholarship ID
  u1000000)  ;; 1 STX contribution
```

### Applying for a Scholarship

```clarity
(contract-call? .scholarship-allocation apply-for-scholarship
  u1
  "Jane Smith"
  "jane.smith@university.edu"
  "CS Major, GPA 3.8, President of Programming Club"
  "Need funding for final year tuition and research project")
```

### Reviewing Applications

```clarity
(contract-call? .scholarship-allocation review-application
  u1          ;; Application ID
  "approved") ;; Decision
```

### Distributing Funds

```clarity
(contract-call? .scholarship-allocation distribute-scholarship
  u1) ;; Application ID
```

## API Reference

### Error Codes

| Code | Name | Description |
|------|------|-------------|
| u100 | ERR_UNAUTHORIZED | Caller not authorized for this action |
| u101 | ERR_SCHOLARSHIP_NOT_FOUND | Scholarship does not exist |
| u102 | ERR_INSUFFICIENT_FUNDS | Not enough funds for operation |
| u103 | ERR_INVALID_AMOUNT | Invalid amount provided |
| u104 | ERR_ALREADY_APPLIED | User has already applied |
| u105 | ERR_APPLICATION_NOT_FOUND | Application does not exist |
| u106 | ERR_SCHOLARSHIP_CLOSED | Scholarship is closed |
| u107 | ERR_INVALID_STATUS | Invalid status for operation |

### Status Values

#### Scholarship Status
- `"open"` - Accepting applications and funding
- `"closed"` - No longer accepting applications
- `"distributed"` - Funds have been distributed

#### Application Status
- `"pending"` - Awaiting review
- `"approved"` - Approved for funding
- `"rejected"` - Application rejected

## Testing

The project includes comprehensive tests covering:

- ✅ Scholarship creation and validation
- ✅ Funding mechanisms and limits
- ✅ Application submission and validation
- ✅ Review and approval processes
- ✅ Fund distribution mechanisms
- ✅ Authorization and access control
- ✅ Transparency and auditability features
- ✅ Edge cases and error handling

## Security Features

### Access Control
- Only scholarship donors can review applications
- Only scholarship donors can distribute funds
- Only scholarship donors can close scholarships
- Students can only apply once per scholarship

### Transparency
- All funding sources are tracked
- All application decisions are recorded
- All fund distributions are logged
- Funding ratios are publicly calculable

### Validation
- Amount validation prevents zero or negative values
- Deadline validation ensures future dates
- Status validation prevents invalid state transitions
- Duplicate application prevention

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Write tests for all new functionality
- Follow Clarity best practices
- Ensure all tests pass before submitting
- Update documentation for new features
- Use descriptive commit messages

## Roadmap

### Phase 1 (Current)
- ✅ Basic scholarship creation and funding
- ✅ Application submission and review
- ✅ Fund distribution
- ✅ Transparency features

### Phase 2 (Planned)
- 🔄 Multi-signature approval for large scholarships
- 🔄 Recurring scholarship support
- 🔄 Integration with educational institutions
- 🔄 Advanced filtering and search

### Phase 3 (Future)
- 📋 NFT certificates for scholarship recipients
- 📋 Reputation system for donors and recipients
- 📋 Advanced analytics and reporting
- 📋 Mobile application interface

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For questions, issues, or contributions:

- 📧 Email: support@scholarshipplatform.com
- 🐛 Issues: [GitHub Issues](https://github.com/yourusername/transparent-scholarship-platform/issues)
- 💬 Discord: [Community Server](https://discord.gg/scholarshipplatform)
- 📖 Documentation: [Wiki](https://github.com/yourusername/transparent-scholarship-platform/wiki)

## Acknowledgments

- Built on [Stacks](https://stacks.co) blockchain
- Developed with [Clarity](https://clarity-lang.org) smart contract language
- Tested with [Vitest](https://vitest.dev)
- Inspired by the need for transparent educational funding

---

**Making education funding transparent, accessible, and trustworthy through blockchain technology.**