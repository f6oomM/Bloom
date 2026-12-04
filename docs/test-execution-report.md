# Bloom — Test Execution Report

## 1. Test Overview

| Item | Details |
|---|---|
| Project | Bloom |
| Course | CSC 305 — Software Engineering |
| Tester | Fajr Alsmail |
| Role | QA Tester |
| Test Date | December 4, 2026 |
| Branch | feature/qa-testing |
| Report Version | 1.0 — Draft |
| Test Method | Manual API and Database Testing |
| Test Scope | Authentication, Authorization, RBAC, and Basic Security |

### 1.1 Objective

The purpose of this testing phase is to verify that Bloom's authentication, authorization, and basic security mechanisms operate as expected, protect user information, and prevent unauthorized access to restricted functionality.

## 2. Test Environment

| Component | Description |
|---|---|
| Operating System | Windows 11 |
| IDE | Visual Studio Code |
| Terminal | Git Bash |
| Backend | FastAPI |
| Database | MySQL 8.0 |
| ORM | SQLAlchemy |
| API Testing Tool | Swagger UI |
| Authentication | JWT Bearer Token |
| Password Hashing | bcrypt |
| Version Control | Git and GitHub |
| Backend URL | http://localhost:8000 |
| Test Data | Fictional seed accounts and QA test accounts |

## 3. Authentication Testing

| Test Case ID | Feature | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| TC-AUTH-01 | Student Login | Successful login and JWT generation | 200 OK; student token generated | PASS |
| TC-AUTH-02 | Organization Login | Successful login and JWT generation | 200 OK; organization token generated | PASS |
| TC-AUTH-03 | Admin Login | Successful login and JWT generation | 200 OK; admin token generated | PASS |
| TC-AUTH-04 | Invalid Password | Reject incorrect credentials | 401 Unauthorized | PASS |
| TC-AUTH-05 | Unregistered Email | Reject unknown account | 401 Unauthorized | PASS |
| TC-AUTH-06 | Missing Password | Reject incomplete request | 422 Validation Error | PASS |
| TC-AUTH-07 | Student Registration | Register student and send verification email | 503; unable to send verification email | BLOCKED |
| TC-AUTH-08 | Organization Registration | Register organization with pending approval | 201 Created; pending approval message returned | PASS |
| TC-AUTH-09 | Duplicate Email | Reject duplicate registration | 409 Conflict | PASS |
| TC-AUTH-10 | Invalid Email Format | Reject invalid email | 400 Bad Request | PASS |
| TC-AUTH-11 | Missing Required Field | Reject incomplete registration | 422 Validation Error | PASS |
| TC-AUTH-12 | Valid OTP Verification | Verify email and activate account | Not executed | DEFERRED |
| TC-AUTH-13 | Invalid OTP Verification | Reject incorrect verification code | Not executed | DEFERRED |
| TC-AUTH-14 | Logout | End the authenticated client session | 200 OK; existing JWT remains valid; frontend token removal not verified | PARTIAL |

### 3.1 Authentication Observations

- An initial database authentication error was resolved by correcting the local database connection configuration.
- Student registration could not be completed because SMTP credentials were not configured.
- Invalid email registration returned HTTP 400 instead of the initially expected HTTP 422. The functional requirement to reject invalid email was satisfied.
- The logout endpoint returned a successful response and instructed the client to remove its token. Frontend token removal requires additional verification.

## 4. Authorization and Role-Based Access Control Testing

| Test Case ID | Feature | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| TC-RBAC-01 | Access Without JWT | Deny unauthenticated access | 401 Unauthorized | PASS |
| TC-RBAC-02 | Student Profile Access | Allow student to access own profile | 200 OK | PASS |
| TC-RBAC-03 | Organization Opportunity Access | Allow organization to access its opportunities | 200 OK | PASS |
| TC-RBAC-04 | Admin User Management Access | Allow admin to retrieve users | User list returned; HTTP status requires confirmation | PROVISIONAL PASS |
| TC-RBAC-05 | Student Access to Admin Endpoint | Deny restricted access | 403 Forbidden | PASS |
| TC-RBAC-06 | Organization Access to Admin Endpoint | Deny restricted access | 403 Forbidden after valid token authorization | PASS |
| TC-RBAC-07 | Student Opportunity Creation | Prevent student from creating opportunities | 403 Forbidden | PASS |
| TC-RBAC-08 | Organization Access to Student Profile Endpoint | Deny restricted access | 403 Forbidden | PASS |
| TC-RBAC-09 | Pending Organization Opportunity Creation | Prevent unapproved organization from creating opportunities | Organization is not approved | PROVISIONAL PASS |
| TC-RBAC-10 | Rejected Organization Opportunity Creation | Prevent rejected organization from creating opportunities | Organization is not approved | PROVISIONAL PASS |
| TC-RBAC-11 | Approved Organization Opportunity Creation | Allow approved organization to submit an opportunity | 201 Created; opportunity submitted for approval | PASS |
| TC-RBAC-12 | Unauthorized Opportunity Modification | Prevent modification of another organization's opportunity | 404 Not Found; original record requires verification | PROVISIONAL PASS |
| TC-RBAC-13 | Unauthorized Application Access | Prevent access to another organization's applications | 404 Not Found | PASS |

### 4.1 Authorization Observations

- Protected endpoints rejected unauthenticated requests.
- Student and organization accounts were denied access to administrative functionality.
- Unapproved organization accounts were prevented from creating opportunities.
- Approved organizations were able to submit opportunities for administrative approval.
- Cross-organization access attempts were rejected.
- Additional verification is required for the four provisionally passed test cases.

## 5. Basic Security Testing

| Test Case ID | Feature | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| TC-SEC-01 | Invalid JWT | Reject invalid authentication token | 401 Unauthorized | PASS |
| TC-SEC-02 | Tampered JWT | Reject modified authentication token | 401 Unauthorized | PASS |
| TC-SEC-03 | Expired JWT | Reject expired authentication token | Awaiting token expiration | PENDING |
| TC-SEC-04 | Password Hashing | Stored passwords conform to bcrypt format | 29 of 29 stored values match bcrypt format and length | PASS |
| TC-SEC-05 | Sensitive Data Exposure | User endpoint does not expose passwords or hashes | No password or password hash exposed by the tested endpoint | PASS |
| TC-SEC-06 | SQL Injection | Reject malicious login input without exposing database errors | 401 Unauthorized; no token or database error returned | PASS |
| TC-SEC-07 | Environment File Protection | Exclude sensitive environment file from Git tracking | File ignored and not currently tracked | PASS |

### 5.1 Password Storage Verification

| Metric | Result |
|---|---:|
| Total User Accounts | 29 |
| Values Matching bcrypt Format | 29 |
| Unexpected Password Formats | 0 |
| Format Compliance | 100% |

Password storage was inspected using a read-only database query without displaying actual password hashes.

### 5.2 Environment File Verification

The following Git commands were used:

- `git check-ignore -v backend/.env`
- `git ls-files -- backend/.env`

The results confirmed that the environment file is excluded by `.gitignore` and is not currently tracked by Git.

### 5.3 Security Testing Limitations

- Password storage verification checked bcrypt format and length, not the complete hashing implementation.
- SQL injection testing covered a specific malicious login input and does not establish comprehensive protection.
- Sensitive data exposure testing was limited to the inspected API responses.
- Environment file verification did not include historical Git commits.
- HTTPS verification is deferred until a deployed environment is available.

## 6. Test Execution Summary

| Test Category | Total | Pass | Provisional Pass | Partial | Blocked | Deferred | Pending | Fail |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Authentication | 14 | 10 | 0 | 1 | 1 | 2 | 0 | 0 |
| Authorization and RBAC | 13 | 9 | 4 | 0 | 0 | 0 | 0 | 0 |
| Basic Security | 7 | 6 | 0 | 0 | 0 | 0 | 1 | 0 |
| **Total** | **34** | **25** | **4** | **1** | **1** | **2** | **1** | **0** |

### 6.1 Status Definitions

- **PASS:** The observed result satisfies the defined test objective.
- **PROVISIONAL PASS:** The observed behavior is correct, but additional evidence is required.
- **PARTIAL:** Only part of the test objective has been verified.
- **BLOCKED:** Testing cannot be completed because of an environmental issue or dependency.
- **DEFERRED:** Testing has been postponed.
- **PENDING:** Testing is awaiting execution or completion.
- **FAIL:** The observed behavior does not satisfy the defined test objective.

## 7. Issues and Observations

| Reference | Description | Classification | Status |
|---|---|---|---|
| OBS-01 | Initial database authentication error | Environment Configuration | Resolved |
| OBS-02 | SMTP configuration prevents student email verification | Environment Dependency | Open |
| OBS-03 | JWT remains valid after API logout | Security Design Observation | Requires Review |
| OBS-04 | Invalid email returns HTTP 400 instead of expected HTTP 422 | Test Expectation Difference | Recorded |
| OBS-05 | Some API error responses are marked as undocumented in Swagger UI | API Documentation Observation | Open |
| OBS-06 | Differences between documented and implemented API endpoint paths | Documentation Consistency | Requires Review |

No confirmed product defects have been established within the completed testing scope at the time of this report.

## 8. Pending Testing Activities

- Complete expired JWT verification.
- Configure SMTP and complete student registration testing.
- Execute valid and invalid OTP verification tests.
- Verify frontend logout and client-side token removal.
- Complete additional verification for provisional RBAC results.
- Perform frontend and backend integration testing when the frontend is ready.
- Verify HTTPS in the deployed environment.
- Perform regression testing after relevant fixes or updates.

## 9. Conclusion

The completed tests demonstrate that Bloom's core authentication, role-based authorization, and selected basic security mechanisms generally behave as expected within the tested local environment.

However, additional testing is required to complete email verification, token expiration, frontend logout, and provisional authorization checks.

This report represents the current QA testing phase and does not constitute final system acceptance or a comprehensive security audit.