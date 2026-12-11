# Bloom database schema

17 tables. The SQL is in `backend/database/schema.sql`; the Python models are in `backend/app/models.py`.
**If you change one, change the other** (and open a pull request that mentions the Database Engineer).

```mermaid
erDiagram
    users ||--o| student_profiles : "has (role = student)"
    users ||--o| organization_profiles : "has (role = organization)"
    users ||--o{ notifications : receives
    organization_profiles ||--o{ opportunities : posts
    opportunities ||--o{ applications : receives
    student_profiles ||--o{ applications : submits
    student_profiles ||--o{ saved_events : "saves to calendar"
    opportunities ||--o{ saved_events : "saved as"
    opportunities ||--o{ teams : "has teams (hackathons)"
    teams ||--o{ team_members : has
    student_profiles ||--o{ team_members : "joins"
    teams ||--o{ team_join_requests : receives
    student_profiles ||--o{ team_join_requests : sends
    student_profiles }o--o{ interests : "student_interests"
    student_profiles }o--o{ skills : "student_skills"
    opportunities }o--o{ interests : "opportunity_interests"
    opportunities }o--o{ skills : "opportunity_skills"
    users ||--o{ email_verifications : verifies
    users o|--o{ organization_profiles : reviews
    users o|--o{ opportunities : reviews
    student_profiles ||--o{ teams : leads
    opportunities o|--o{ notifications : relates_to
```

## Tables

| Table | Purpose |
|---|---|
| `users` | Login account for every role (`student`, `organization`, `admin`). Passwords are stored as hashes only. |
| `student_profiles` | The LinkedIn-style student page (no CV upload). `looking_for_team` makes a student visible in hackathon teammate search. |
| `interests`, `skills` | Lookup lists of interests and skills. |
| `student_interests`, `student_skills` | Many-to-many links to student profiles. |
| `opportunity_interests`, `opportunity_skills` | Many-to-many links to opportunities. Interest filtering and required skills use the existing lookup lists. |
| `organization_profiles` | Company details, industry, and optional contact email separate from login email. `approval_status` is `pending` until an admin approves. |
| `opportunities` | Hackathons, internships, co-ops, volunteering, workshops, seminars. `status` is `pending` -> `approved` / `rejected` by an admin. Indexed on status+type, city, start date and deadline for fast filtering. |
| `applications` | A student applying to an opportunity. One application per student per opportunity (unique key). |
| `saved_events` | The student's personal calendar. `remind_at` drives reminder notifications when due notifications are fetched. |
| `teams`, `team_members`, `team_join_requests` | Team formation for hackathons and group projects. |
| `notifications` | In-app alerts: application updates, event reminders, team requests, approval results. |
| `email_verifications` | Hashed email OTPs and verification state. |

## Rules the application code must enforce
These cannot be expressed in SQL alone:
- `student_profiles.user_id` must belong to a user with role `student`; `organization_profiles.user_id` to role `organization`.
- Only `approved` organizations can post, and only `approved` opportunities are shown to students.
- A team cannot exceed `max_members`; the team leader is also inserted into `team_members` with role `leader`.
- Deleting a user deletes their profile, applications, calendar entries and notifications (cascade).
- Only the owning approved organization may edit its profile or opportunities. Editing an approved opportunity returns it to pending review; closing applications updates the deadline.
- Students access only their own private profile, applications, calendar and notifications. Public teammate search exposes opted-in profiles without login credentials.

## Schema updates

- `photo_url` in `student_profiles` and `image_url` in `opportunities` store local uploaded picture paths.
- `opportunity_skills` has a composite primary key (`opportunity_id`, `skill_id`) and cascading foreign keys to `opportunities.id` and `skills.id`.
- `organization_profiles.industry` (VARCHAR(100), nullable) and `contact_email` (VARCHAR(255), nullable) preserve existing rows. A missing contact email falls back to the account email in application responses.
- Existing databases should apply `001_opportunity_skills.sql` and `002_organization_contact.sql` only as required, after backup. See the project README. New databases already contain these changes.

The physical ERD is available in `bloom-erd.png` (editable Graphviz source: `bloom-erd.dot`). Arrows point from foreign keys to referenced keys. See `schema.sql` for enum values, nullability, composite unique constraints and indexes.

### email_verifications
Stores the one-time password (OTP) sent to a student's email when registering.
The code is stored hashed, never as plain text.

| Column     | Type         | Notes                                      |
|------------|--------------|--------------------------------------------|
| id         | INT          | Primary key                                |
| user_id    | INT          | Foreign key to users(id)                   |
| code_hash  | VARCHAR(255) | Hashed OTP                                 |
| expires_at | DATETIME     | When the code stops working                |
| attempts   | TINYINT      | Number of wrong guesses so far             |
| is_used    | BOOLEAN      | True once the code has been verified       |
| created_at | DATETIME     | When the code was created                  |