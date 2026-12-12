# Bloom — Test Execution Report

**Version 2.0 — Final local QA update | December 11, 2026**

**Tested implementation branch:** `feature/qa-fixes`
**Final local result:** 69/69 backend tests, 14/14 frontend tests, successful production build and reported successful local acceptance smoke checks. See Sections 10–15 for the final results and limitations.

## Initial QA record — December 4, 2026

The following original sections are retained as a historical baseline. Their dates, statuses, counts, observations and conclusions describe that phase only; the final update below supersedes them for current status.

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

## 10. Final Test Scope and Evidence — December 11, 2026

The final local QA cycle extended the initial API and database checks to student, organization and administrator workflows, frontend integration, regression tests, account isolation, responsive layout and a production build. The final implementation branch is `feature/qa-fixes`; the report files are maintained on the QA reporting branch.

| Evidence | Result |
|---|---|
| Initial backend automated suite | 38 tests passed, as reported before the fix cycle. |
| Earlier STS execution | 45/46 reported passed; the outstanding SMTP-related case was subsequently retested after local configuration. This is a historical result, not a new execution of every STS case. |
| Final backend suite | 69 passed, 0 failed, 308 warnings, 113.90 s. |
| Final frontend suite | 14 passed, 0 failed, 0 skipped, 536.5849 ms. |
| Frontend production build | Vite v8.3.8; 28 modules transformed; completed in 460 ms. |
| Local acceptance smoke checks | Reported passed for Student, Organization and Admin after test data cleanup. |
| Dependency verification | `pip check` reported no broken requirements; dry-run requirements installation found required packages already installed. |
| Repository baseline for delivery | `fd45a7c` (setup/database documentation); preceding `22ff18c` adds account isolation and permission tests. Working tree reported clean; 19 local commits ahead of the then-known `origin/dev`. Remote integration not yet verified at report preparation. |

### 10.1 Follow-up to Initial Test Results

| Original reference | Follow-up disposition |
|---|---|
| TC-AUTH-07, TC-AUTH-12 | Student registration and email verification reported successful after SMTP configuration. |
| TC-AUTH-13 | OTP automated tests included in successful regression; a separate final manual incorrect-OTP trace was not supplied. |
| TC-AUTH-14 | Frontend token removal, offline logout and independent tab sessions tested. Current backend checks revoked JWT identifiers in memory. Persistence across restart is not established. |
| TC-RBAC-04, 09, 10, 12 | Subsequent admin access, approval restrictions and cross-account permission checks provide additional evidence. The original provisional rows remain unchanged as historical results; individual original HTTP traces are not reproduced here. |
| TC-SEC-03 | Expired-token rejection reported verified during follow-up; frontend invalid/expired-session handling also passed automated tests. |
| TC-SEC-07 | Final `git check-ignore` and `git ls-files -- backend/.env` confirmed local environment file ignored and not currently tracked. This does not prove historical Git secrecy. |

## 11. Additional Manual and Integration Testing

| ID | Scenario | Reported observed result | Status |
|---|---|---|---|
| T01 | Organization registration through frontend | Registration submitted with pending approval. | PASS |
| T02 | Pending organization attempts opportunity creation | Creation restricted until approval. | PASS |
| T03 | Admin notification workflow | New organization and opportunity submissions notified admin. | PASS |
| T04 | Calendar reminder lifecycle | Set, edit, cancel and deliver; no duplicate observed. | PASS |
| T05 | Account isolation and permissions | Separate student sessions, account-bound writes and cross-account restrictions checked; targeted backend tests also passed. | PASS |
| T06 | Team capacity and join state | Full team restricted further joins in sequential test; join state displayed. | PASS |
| T07 | Approved opportunity edited | Returns to pending review; admin notified; reapproval reflected in student view. | PASS |
| T08 | Application-disabled opportunity | Application rejected by backend; frontend restricts application. | PASS |
| T09 | Rejection reason notification | Organization receives rejection reason. | PASS |
| T10 | Responsive layouts | Student, Organization and Admin checked at 390, 768 and 1440 px using browser emulation. | PASS |
| T11 | Final regression and local acceptance | Backend and frontend suites passed, production build succeeded, local smoke checks reported passed. | PASS |

**Additional check summary:** 11/11 reported passed within the specified scope. These checks overlap the fix and regression registers and must not be added to the automated test count.

## 12. Final Automated Regression

| Suite | Executed | Passed | Failed | Pass rate |
|---|---:|---:|---:|---:|
| Backend (Pytest) | 69 | 69 | 0 | 100% |
| Frontend (Node.js test runner) | 14 | 14 | 0 | 100% |
| **Total** | **83** | **83** | **0** | **100%** |

The 100% pass rate describes the executed automated tests, not code coverage, requirement coverage or absence of defects. The backend warning count is recorded without assuming that every warning is harmless. Targeted test-run counts are not added to the final totals because suites overlap.

### 12.1 Reproduction Commands

From the repository root, using Git Bash with the backend environment activated and frontend dependencies installed:

```bash
cd backend
source .venv/Scripts/activate
python -m pytest -v
cd ..
node --test frontend/tests/*.test.mjs
cd frontend
npm run build
```

The final frontend suite verified role restoration using server identity, invalid/expired session rejection, absence of local demo account fallback, logout and offline cleanup, independent tab identities, account-bound profile writes, and stale-response protection. The production build is a separate build check, not an extra automated test.

## 13. Database and Delivery Verification

The updated database schema contains 17 tables, including the new `opportunity_skills` association. Existing databases require the repository's migration instructions; fresh databases use the updated schema. Two migration files are present: `001_opportunity_skills.sql` and `002_organization_contact.sql`.

A local database backup was exported before test data cleanup. Temporary QA records were removed, selected original values restored, and one QA student retained intentionally. Final reported counts after cleanup:

| Table | Records |
|---|---:|
| users | 29 |
| opportunities | 26 |
| teams | 3 |
| applications | 16 |
| saved_events | 18 |
| team_join_requests | 3 |
| team_members | 8 |
| notifications | 12 |

Selected student identities, organization approval states and an original application status were verified. This is not a full comparison against every seed field, a restore test, or an assertion that all QA artifacts were removed. The database backup was kept outside the repository; no confidential backup or credentials are included in this report.

The repository README, database documentation, ERD and ignore rules were updated. Requirements and frontend dependencies were reviewed in the existing local environment. A clean-environment installation was not executed. Environment files, the local virtual environment, `node_modules`, frontend build output and the upload directory were checked against Git ignore rules; historical secret scanning and remote branch review are separate delivery checks.

## 14. Limitations and Outstanding Verification

- Local testing does not establish production HTTPS, availability, recovery, performance or concurrent-user requirements. Comprehensive penetration testing and cross-browser/physical-device validation were not performed.
- Team capacity was checked sequentially rather than under concurrent requests.
- Reminder delivery depends on notification fetching/polling and was not verified as an independent background service while signed out.
- Native date/time control language depends on browser settings; English browser behavior was checked, not all locales.
- JWT revocation is held in process memory. Persistent or multi-instance revocation is outside verified scope; offline logout clears local state but may not revoke the remote token immediately.
- No individual analysis of the 308 backend warnings was supplied with the final test summary.
- API error-response documentation and complete endpoint reconciliation with the submitted design remain follow-up observations (OBS-05 and OBS-06).
- The previously submitted STS and other academic documents are unchanged. The baseline and final counts in this report describe distinct scopes and should not be combined.

## 15. Final Local QA Conclusion

The reported local final acceptance smoke checks and all 83 automated regression tests passed. All 17 mandatory fix items were verified, and all 24 enhancement items were addressed, including one with a browser-dependent limitation. The 11 additional tracked checks passed. The production frontend build also succeeded.

The tested local implementation is ready for repository integration review, subject to the limitations above, final branch comparison and normal team approval. This conclusion does not certify an untested deployment or guarantee that no defects remain.
