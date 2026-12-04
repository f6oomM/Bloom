# Bloom — Defect and Observation Log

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