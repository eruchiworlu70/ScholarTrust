;; Transparent Scholarship Funding and Distribution Platform
;; Smart Contract for managing scholarships with full transparency

;; Constants
(define-constant CONTRACT_OWNER tx-sender)
(define-constant ERR_UNAUTHORIZED (err u100))
(define-constant ERR_SCHOLARSHIP_NOT_FOUND (err u101))
(define-constant ERR_INSUFFICIENT_FUNDS (err u102))
(define-constant ERR_INVALID_AMOUNT (err u103))
(define-constant ERR_ALREADY_APPLIED (err u104))
(define-constant ERR_APPLICATION_NOT_FOUND (err u105))
(define-constant ERR_SCHOLARSHIP_CLOSED (err u106))
(define-constant ERR_INVALID_STATUS (err u107))

;; Data Variables
(define-data-var scholarship-counter uint u0)
(define-data-var application-counter uint u0)

;; Data Maps
(define-map scholarships
  { scholarship-id: uint }
  {
    name: (string-ascii 100),
    description: (string-ascii 500),
    amount: uint,
    total-funding: uint,
    remaining-funds: uint,
    donor: principal,
    criteria: (string-ascii 300),
    deadline: uint,
    status: (string-ascii 20), ;; "open", "closed", "distributed"
    created-at: uint
  }
)

(define-map applications
  { application-id: uint }
  {
    scholarship-id: uint,
    applicant: principal,
    student-name: (string-ascii 100),
    student-email: (string-ascii 100),
    academic-info: (string-ascii 500),
    financial-need: (string-ascii 300),
    status: (string-ascii 20), ;; "pending", "approved", "rejected"
    submitted-at: uint,
    reviewed-at: (optional uint)
  }
)

(define-map user-applications
  { user: principal, scholarship-id: uint }
  { application-id: uint }
)

(define-map scholarship-applications
  { scholarship-id: uint }
  { application-count: uint }
)

(define-map disbursements
  { disbursement-id: uint }
  {
    scholarship-id: uint,
    recipient: principal,
    amount: uint,
    disbursed-at: uint,
    transaction-hash: (buff 32)
  }
)

;; Public Functions

;; Create a new scholarship
(define-public (create-scholarship 
  (name (string-ascii 100))
  (description (string-ascii 500))
  (amount uint)
  (criteria (string-ascii 300))
  (deadline uint))
  (let 
    (
      (scholarship-id (+ (var-get scholarship-counter) u1))
      (current-block stacks-block-height)
    )
    (asserts! (> amount u0) ERR_INVALID_AMOUNT)
    (asserts! (> deadline current-block) ERR_INVALID_AMOUNT)
    
    (map-set scholarships
      { scholarship-id: scholarship-id }
      {
        name: name,
        description: description,
        amount: amount,
        total-funding: u0,
        remaining-funds: u0,
        donor: tx-sender,
        criteria: criteria,
        deadline: deadline,
        status: "open",
        created-at: current-block
      }
    )
    
    (map-set scholarship-applications
      { scholarship-id: scholarship-id }
      { application-count: u0 }
    )
    
    (var-set scholarship-counter scholarship-id)
    (ok scholarship-id)
  )
)

;; Fund a scholarship
(define-public (fund-scholarship (scholarship-id uint) (funding-amount uint))
  (let 
    (
      (scholarship (unwrap! (map-get? scholarships { scholarship-id: scholarship-id }) ERR_SCHOLARSHIP_NOT_FOUND))
      (current-funding (get total-funding scholarship))
      (current-remaining (get remaining-funds scholarship))
    )
    (asserts! (> funding-amount u0) ERR_INVALID_AMOUNT)
    (asserts! (is-eq (get status scholarship) "open") ERR_SCHOLARSHIP_CLOSED)
    
    ;; Transfer STX to contract
    (try! (stx-transfer? funding-amount tx-sender (as-contract tx-sender)))
    
    ;; Update scholarship funding
    (map-set scholarships
      { scholarship-id: scholarship-id }
      (merge scholarship {
        total-funding: (+ current-funding funding-amount),
        remaining-funds: (+ current-remaining funding-amount)
      })
    )
    
    (ok true)
  )
)

;; Submit scholarship application
(define-public (apply-for-scholarship
  (scholarship-id uint)
  (student-name (string-ascii 100))
  (student-email (string-ascii 100))
  (academic-info (string-ascii 500))
  (financial-need (string-ascii 300)))
  (let 
    (
      (scholarship (unwrap! (map-get? scholarships { scholarship-id: scholarship-id }) ERR_SCHOLARSHIP_NOT_FOUND))
      (application-id (+ (var-get application-counter) u1))
      (current-block stacks-block-height)
      (app-count-data (default-to { application-count: u0 } 
        (map-get? scholarship-applications { scholarship-id: scholarship-id })))
    )
    (asserts! (is-eq (get status scholarship) "open") ERR_SCHOLARSHIP_CLOSED)
    (asserts! (< current-block (get deadline scholarship)) ERR_SCHOLARSHIP_CLOSED)
    (asserts! (is-none (map-get? user-applications { user: tx-sender, scholarship-id: scholarship-id })) ERR_ALREADY_APPLIED)
    
    ;; Create application
    (map-set applications
      { application-id: application-id }
      {
        scholarship-id: scholarship-id,
        applicant: tx-sender,
        student-name: student-name,
        student-email: student-email,
        academic-info: academic-info,
        financial-need: financial-need,
        status: "pending",
        submitted-at: current-block,
        reviewed-at: none
      }
    )
    
    ;; Track user application
    (map-set user-applications
      { user: tx-sender, scholarship-id: scholarship-id }
      { application-id: application-id }
    )
    
    ;; Update application count
    (map-set scholarship-applications
      { scholarship-id: scholarship-id }
      { application-count: (+ (get application-count app-count-data) u1) }
    )
    
    (var-set application-counter application-id)
    (ok application-id)
  )
)

;; Review and approve/reject application (only scholarship donor)
(define-public (review-application (application-id uint) (decision (string-ascii 20)))
  (let 
    (
      (application (unwrap! (map-get? applications { application-id: application-id }) ERR_APPLICATION_NOT_FOUND))
      (scholarship-id (get scholarship-id application))
      (scholarship (unwrap! (map-get? scholarships { scholarship-id: scholarship-id }) ERR_SCHOLARSHIP_NOT_FOUND))
      (current-block stacks-block-height)
    )
    (asserts! (is-eq tx-sender (get donor scholarship)) ERR_UNAUTHORIZED)
    (asserts! (is-eq (get status application) "pending") ERR_INVALID_STATUS)
    (asserts! (or (is-eq decision "approved") (is-eq decision "rejected")) ERR_INVALID_STATUS)
    
    ;; Update application status
    (map-set applications
      { application-id: application-id }
      (merge application {
        status: decision,
        reviewed-at: (some current-block)
      })
    )
    
    (ok true)
  )
)

;; Distribute scholarship funds to approved applicant
(define-public (distribute-scholarship (application-id uint))
  (let 
    (
      (application (unwrap! (map-get? applications { application-id: application-id }) ERR_APPLICATION_NOT_FOUND))
      (scholarship-id (get scholarship-id application))
      (scholarship (unwrap! (map-get? scholarships { scholarship-id: scholarship-id }) ERR_SCHOLARSHIP_NOT_FOUND))
      (recipient (get applicant application))
      (amount (get amount scholarship))
      (remaining-funds (get remaining-funds scholarship))
      (current-block stacks-block-height)
    )
    (asserts! (is-eq tx-sender (get donor scholarship)) ERR_UNAUTHORIZED)
    (asserts! (is-eq (get status application) "approved") ERR_INVALID_STATUS)
    (asserts! (>= remaining-funds amount) ERR_INSUFFICIENT_FUNDS)
    
    ;; Transfer funds to recipient
    (try! (as-contract (stx-transfer? amount tx-sender recipient)))
    
    ;; Update scholarship remaining funds
    (map-set scholarships
      { scholarship-id: scholarship-id }
      (merge scholarship {
        remaining-funds: (- remaining-funds amount)
      })
    )
    
    ;; Record disbursement for transparency
    (map-set disbursements
      { disbursement-id: current-block }
      {
        scholarship-id: scholarship-id,
        recipient: recipient,
        amount: amount,
        disbursed-at: current-block,
        transaction-hash: 0x00 ;; Would be actual tx hash in production
      }
    )
    
    (ok true)
  )
)

;; Close scholarship (only donor)
(define-public (close-scholarship (scholarship-id uint))
  (let 
    (
      (scholarship (unwrap! (map-get? scholarships { scholarship-id: scholarship-id }) ERR_SCHOLARSHIP_NOT_FOUND))
    )
    (asserts! (is-eq tx-sender (get donor scholarship)) ERR_UNAUTHORIZED)
    (asserts! (is-eq (get status scholarship) "open") ERR_INVALID_STATUS)
    
    (map-set scholarships
      { scholarship-id: scholarship-id }
      (merge scholarship { status: "closed" })
    )
    
    (ok true)
  )
)

;; Read-only functions for transparency

(define-read-only (get-scholarship (scholarship-id uint))
  (map-get? scholarships { scholarship-id: scholarship-id })
)

(define-read-only (get-application (application-id uint))
  (map-get? applications { application-id: application-id })
)

(define-read-only (get-user-application (user principal) (scholarship-id uint))
  (map-get? user-applications { user: user, scholarship-id: scholarship-id })
)

(define-read-only (get-scholarship-stats (scholarship-id uint))
  (map-get? scholarship-applications { scholarship-id: scholarship-id })
)

(define-read-only (get-disbursement (disbursement-id uint))
  (map-get? disbursements { disbursement-id: disbursement-id })
)

(define-read-only (get-scholarship-count)
  (var-get scholarship-counter)
)

(define-read-only (get-application-count)
  (var-get application-counter)
)

;; Check if user has already applied for a scholarship
(define-read-only (has-applied (user principal) (scholarship-id uint))
  (is-some (map-get? user-applications { user: user, scholarship-id: scholarship-id }))
)

;; Get scholarship funding transparency
(define-read-only (get-funding-transparency (scholarship-id uint))
  (match (map-get? scholarships { scholarship-id: scholarship-id })
    scholarship (some {
      total-funding: (get total-funding scholarship),
      remaining-funds: (get remaining-funds scholarship),
      allocated-amount: (get amount scholarship),
      funding-ratio: (/ (* (get total-funding scholarship) u100) (get amount scholarship))
    })
    none
  )
)