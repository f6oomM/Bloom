# Bloom — Defect and Observation Log

**Version 2.0 — Final local QA update | December 11, 2026**

**Current disposition:** 17 mandatory fixes and 24 enhancement items addressed and retested in the reported local scope; E21 retains a browser-dependent limitation. Two original API documentation observations remain open for review. The final automated regression passed 83 of 83 tests. See Sections 7–10 for current issue status and limitations.

## Initial QA record — December 4, 2026

The following original sections are retained as a historical baseline. Their dates, statuses, counts, observations and conclusions describe that phase only; the final update below supersedes them for current status.

## 1. Overview

| Item | Details |
|---|---|
| Project | Bloom |
| Course | CSC 305 — Software Engineering |
| Reported By | Fajr Alsmail |
| Role | QA Tester |
| Date | December 4, 2026 |
| Version | 1.0 — Draft |
| Environment | Local Development Environment |

## 2. Issue Summary

| ID | Title | Classification | Suggested Priority | Status |
|---|---|---|---|---|
| OBS-01 | Database Connection Error | Environment Configuration | High | Resolved |
| OBS-02 | Student Email Verification Blocked | Environment Dependency | High | Open |
| OBS-03 | JWT Remains Valid After Logout | Security Design Observation | Medium | Requires Review |
| OBS-04 | Invalid Email HTTP Status Difference | Test Expectation Difference | Low | Recorded |
| OBS-05 | Undocumented API Error Responses | API Documentation | Low | Open |
| OBS-06 | API Endpoint Documentation Differences | Documentation Consistency | Medium | Requires Review |

## 3. Detailed Issue Records

### OBS-01 — Database Connection Error

- **Related Test Case:** TC-AUTH-01
- **Affected Module:** Authentication / Database Configuration
- **Classification:** Environment Configuration
- **Suggested Priority:** High
- **Status:** Resolved

**Steps to Reproduce:**

1. Start the backend with incorrect database credentials.
2. Open Swagger UI.
3. Submit valid student credentials to `POST /auth/login`.

**Expected Result:**

The system successfully connects to the database and authenticates the student.

**Actual Result:**

The API returned HTTP 500 due to a MySQL access denied error.

**Impact:**

Authentication could not be completed in the local environment.

**Resolution:**

The local database connection configuration was corrected, and the backend was restarted.

**Retest Result:**

Student login returned HTTP 200 and generated a valid JWT.

**QA Conclusion:**

Resolved local configuration issue. No confirmed product defect.

---

### OBS-02 — Student Email Verification Blocked

- **Related Test Cases:** TC-AUTH-07, TC-AUTH-12, TC-AUTH-13
- **Affected Module:** Authentication / Email Verification
- **Classification:** Environment Dependency
- **Suggested Priority:** High
- **Status:** Open

**Steps to Reproduce:**

1. Start the backend without valid SMTP credentials.
2. Open `POST /auth/register/student` in Swagger UI.
3. Submit valid student registration data.
4. Execute the request.

**Expected Result:**

The student registration request succeeds, and a verification code is sent to the registered email address.

**Actual Result:**

HTTP 503 Service Unavailable.

Response:

`Unable to send verification email. Please try again later.`

**Impact:**

The complete student registration and email verification workflow cannot be validated. OTP verification testing remains incomplete.

**Recommended Action:**

Configure a valid project SMTP account and application password securely in the local environment.

**Retest Required:** Yes.

**QA Conclusion:**

Testing is blocked by an external service configuration dependency. A product defect has not been confirmed.

---

### OBS-03 — JWT Remains Valid After Logout

- **Related Test Case:** TC-AUTH-14
- **Affected Module:** Authentication / Session Management
- **Classification:** Security Design Observation
- **Suggested Priority:** Medium
- **Status:** Requires Review

**Steps to Reproduce:**

1. Log in using a valid student account.
2. Authorize Swagger UI using the generated JWT.
3. Execute `POST /auth/logout`.
4. Execute `GET /auth/me` using the same JWT.

**Expected Result:**

The logout operation ends the authenticated client session.

**Actual Result:**

The logout endpoint returned HTTP 200 and instructed the client to remove the token. The original JWT remained valid and could still access `GET /auth/me`.

**Impact:**

A retained JWT can continue accessing protected endpoints while it remains valid.

**Recommended Action:**

Confirm the intended logout design with the authentication developer. Verify that the frontend removes the authentication token and prevents access to protected pages after logout.

If immediate server-side token invalidation is required, review the current session management implementation.

**Retest Required:** Yes.

**QA Conclusion:**

This is a security design observation. It is not classified as a confirmed defect until the intended logout requirements are clarified.

---

### OBS-04 — Invalid Email HTTP Status Difference

- **Related Test Case:** TC-AUTH-10
- **Affected Module:** Organization Registration
- **Classification:** Test Expectation Difference
- **Suggested Priority:** Low
- **Status:** Recorded

**Steps to Reproduce:**

1. Open `POST /auth/register/organization`.
2. Enter valid registration data except for the email address.
3. Set the contact email to an invalid email format.
4. Execute the request.

**Expected Result:**

The invalid email is rejected. The initial test case anticipated HTTP 422.

**Actual Result:**

HTTP 400 Bad Request.

Response:

`Please enter a valid email address.`

**Impact:**

No functional failure was observed. The invalid registration request was rejected successfully.

**Recommended Action:**

Align the test case and API documentation with the intended validation status code.

**Retest Required:** No, unless validation behavior changes.

**QA Conclusion:**

The functional test passed. The HTTP status difference is not a confirmed product defect.

---

### OBS-05 — Undocumented API Error Responses

- **Affected Module:** API Documentation
- **Classification:** Documentation Issue
- **Suggested Priority:** Low
- **Status:** Open

**Steps to Reproduce:**

1. Open Swagger UI.
2. Execute an authentication or authorization request that produces an error response.
3. Inspect the returned HTTP status and its documentation label.

**Expected Result:**

Common API error responses are documented with appropriate status codes and response descriptions.

**Actual Result:**

Several observed error responses were labeled as undocumented in Swagger UI, including HTTP 400, 401, 403, 404, 409, and 503.

**Impact:**

Incomplete API response documentation may make frontend integration, testing, and error handling more difficult.

**Recommended Action:**

Review the affected FastAPI endpoints and document their supported error responses in the OpenAPI specification.

**Retest Required:** Yes, after documentation updates.

**QA Conclusion:**

API documentation improvement is recommended. The observed error responses themselves do not establish a functional failure.

---

### OBS-06 — API Endpoint Documentation Differences

- **Affected Module:** Authentication / Organization / Opportunity APIs
- **Classification:** Documentation Consistency
- **Suggested Priority:** Medium
- **Status:** Requires Review

**Description:**

During testing, differences were identified between previously documented API endpoint paths and the endpoints available in Swagger UI.

**Observed Implementation Examples:**

- `POST /auth/register/student`
- `POST /auth/register/organization`
- `POST /organizations/opportunities`
- `GET /organizations/me/opportunities`
- `PUT /organizations/me/opportunities/{opportunity_id}`

**Expected Result:**

The approved software design documentation and implemented API endpoints remain consistent.

**Actual Result:**

Some implemented endpoint paths differ from the previously documented API design.

**Impact:**

Inconsistent documentation may cause integration difficulties, incorrect test cases, and confusion during maintenance.

**Recommended Action:**

Review the current implementation against the approved Software Design Document and determine whether the documentation or implementation requires an update.

**Retest Required:** Documentation consistency review.

**QA Conclusion:**

A documentation discrepancy has been identified. Further review is required before classifying it as an implementation defect.

## 4. Issue Management Process

1. Identify and reproduce the issue.
2. Record the expected and actual behavior.
3. Classify the issue and suggest its priority.
4. Report actionable issues through GitHub Issues.
5. Allow the project manager to confirm priority and assign the responsible team member.
6. Allow the responsible developer to implement the required correction.
7. Retest the affected functionality.
8. Close the issue after successful verification.

## 5. Current QA Assessment

At the time of this report:

- No confirmed functional product defects have been established.
- One local environment configuration issue has been resolved.
- One external service configuration issue remains open.
- One security design observation requires clarification.
- One test expectation difference has been recorded.
- Two API documentation observations require attention.

This log will be updated as additional testing, issue investigation, and regression testing are completed.

## 6. Security and Confidentiality

Actual passwords, JWT values, database credentials, SMTP application passwords, and other confidential configuration values must not be included in this document or published through GitHub Issues.

## 7. Final Update — Original Observations

| ID | Current status | Resolution / follow-up evidence |
|---|---|---|
| OBS-01 | Resolved | Local database configuration corrected; authentication and subsequent local regression completed. |
| OBS-02 | Resolved locally | SMTP configured and real email verification workflow reported successful. OTP automated regression also passed. SMTP remains an external configuration dependency. |
| OBS-03 | Resolved within local scope | Current logout records the JWT identifier in a server-side revocation dictionary; protected requests check that dictionary. Frontend logout clears session data, including on network failure. Revocation state is in memory, not persistent across server restarts or shared across processes. Offline logout cannot guarantee immediate server-side revocation. |
| OBS-04 | Recorded | Invalid email is rejected; the initial HTTP status expectation discrepancy is retained. |
| OBS-05 | Open — documentation | Complete OpenAPI error-response documentation has not been verified. |
| OBS-06 | Requires review — documentation | Repository setup and database documentation updated. Full reconciliation with the previously submitted design document has not been verified. |

## 8. Mandatory Fixes — Final Retest Register

The following IDs are the subsequent QA tracking identifiers, not replacements for the original OBS or STS identifiers. “Verified” refers to the reported targeted and final local QA checks; it does not imply exhaustive testing of every input or environment.

| ID | Issue / required functionality | Resolution and verification | Status |
|---|---|---|---|
| M01 | Applicant details | Organization can inspect its applicants' detailed profiles; owner-only access checks and manual review completed. | Verified |
| M02 | Organization profile editing | Profile fields persist, including industry and independent contact email; registration defaults contact email to account email. Admin review and manual persistence checks completed. Existing industry values are not backfilled. | Verified |
| M03 | Opportunity keyword search | Keyword search, no-result and clear-search behavior manually checked. | Verified |
| M04 | Close applications | Closing an approved opportunity ends the application period without deleting the listing; expired application restrictions checked. | Verified |
| M05 | New application notification | Organization receives a notification for a new application; targeted tests and manual flow completed. | Verified |
| M06 | Admin notifications | New organization and opportunity submissions notify admin; approval and notification flows checked. | Verified |
| M07 | Offline opportunity city | Missing city rejected for offline opportunities; targeted and manual validation completed. | Verified |
| M08 | Opportunity date validation | Required dates and ordering enforced; same-day dates allowed; missing and inconsistent dates checked. | Verified |
| M09 | Validation feedback | Opportunity form displays field-specific validation feedback; selected invalid inputs checked. | Verified |
| M10 | Required skills and interests | Opportunity skills association added; create/edit, admin and student display, and interest filtering checked. | Verified |
| M11 | Find teammates | Active opted-in students available to other students, excluding self; visibility changes checked. | Verified |
| M12 | Calendar reminders | Set, edit, cancel and deliver reminders; duplicate prevention checked. Delivery is polling/request based. | Verified |
| M13 | Organization notification state | Read/unread state and badge behavior checked. | Verified |
| M14 | Application status updates | Under Review status and associated student notification checked. | Verified |
| M15 | Admin review details | Full review details and read-only user profiles; approval workflow and re-review notification checked. | Verified |
| M16 | Authentication fallback and session restoration | Removed local demo authentication fallback; verified server-backed identity, role restoration and network-failure behavior. | Verified |
| M17 | Account identity and session isolation | Per-tab session storage, account-bound profile writes and stale-session guards. Automated and manual multi-tab isolation checks passed; affected original profile restored. The pre-fix root cause was suspected shared session state, not conclusively reproduced. | Verified |

## 9. Enhancement Register

| ID | Enhancement and observed verification | Status |
|---|---|---|
| E01 | Student notification unread state and badge. | Verified |
| E02 | Organization notification unread state and badge. | Verified |
| E03 | Disable Apply for expired opportunities. | Verified |
| E04 | Already-applied state prevents repeat application. | Verified |
| E05 | Team join status reflects pending/accepted/declined state. | Verified |
| E06 | Team creation selection restricted to eligible opportunities. | Verified |
| E07 | Pending/rejected organizations cannot access opportunity creation. | Verified |
| E08 | Admin review details scroll into view. | Verified |
| E09 | Organization name displayed instead of only its ID. | Verified |
| E10 | Admin user role filtering. | Verified |
| E11 | Admin user names displayed. | Verified |
| E12 | Admin user emails displayed. | Verified |
| E13 | Demo authentication hint removed. | Verified |
| E14 | Technical API footer text removed. | Verified |
| E15 | Withdrawal confirmation; cancellation preserves application. | Verified |
| E16 | Application deadline hidden for opportunities without applications. | Verified |
| E17 | Find Team restricted to applicable opportunities. | Verified |
| E18 | Calendar event type label corrected. | Verified |
| E19 | Saved state prevents repeat save. | Verified |
| E20 | Session restoration after page refresh. | Verified |
| E21 | Date/time control display checked with English browser settings. Native controls remain browser/locale dependent. | Verified with limitation |
| E22 | Calendar reminder settings and cancellation. | Verified |
| E23 | Periodic data refresh checked across approval and application views. | Verified |
| E24 | Admin read-only user profile views. | Verified |

**Register disposition:** 17/17 mandatory items verified; 23/24 enhancement items verified without a recorded item-specific limitation, and 1/24 verified with the E21 limitation. These counts are work-item counts, not test-case counts or code coverage.

## 10. Remaining Risks and Closure Conditions

- OBS-05 and OBS-06 remain documentation follow-up items; they are not represented as fixed. Previously submitted academic documents remain unchanged.
- Local session revocation is process-local and nonpersistent. Multi-instance deployment and restart behavior require separate verification and design review.
- Reminders are delivered through notification requests/polling; no independent background delivery service was verified.
- Team capacity checks covered sequential operations, not simultaneous load or race conditions.
- Browser-native control language may vary; responsive checks used browser emulation rather than physical-device coverage.
- Performance, load, production HTTPS, uptime, and recovery testing were not established by this local QA cycle.
- Final backend run reported 308 warnings; the warning list was not supplied for individual classification.
- Database cleanup preserved the intended QA student and selected original records; counts and selected values were checked, not a complete field-by-field restoration audit.
- This log records reported implementation and retest results, not a guarantee of defect-free operation or a comprehensive security audit.
