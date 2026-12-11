# Bloom

A student-opportunities website (hackathons, co-ops, internships, volunteering, workshops) with three interfaces: Student, Organization/Company, and Admin.
Course project for CSC 305 (Software Engineering), IAU.

**Stack:** FastAPI (Python) · React.js + Tailwind CSS · MySQL + SQLAlchemy · JWT · Figma · Git/GitHub

## Folder structure
```
Bloom/
|-- README.md                    Project overview and setup steps
|-- .gitignore                   Files Git must ignore (.env, .venv, node_modules, ...)
|-- backend/
|   |-- requirements.txt         Python packages to install
|   |-- .env.example             Template for your private .env (never commit .env)
|   |-- app/
|   |   |-- main.py              FastAPI app and the /health endpoint
|   |   |-- database.py          Database connection and session
|   |   |-- models.py            SQLAlchemy models (must match schema.sql)
|   |   |-- init_db.py           Creates the tables from the models
|   |   |-- notifications.py     Helper that creates in-app notifications
|   |   |-- image_url.py         Checks that a picture link points to our uploads
|   |   `-- routers/             API endpoints, one file per area
|   |       |-- auth.py              Register, log in, email code (OTP), logout
|   |       |-- students.py          Student profile, applications, calendar, notifications, teams
|   |       |-- organizations.py     Organization profile, opportunities, applications, notifications
|   |       |-- opportunities.py     Public list, search, filter and details
|   |       |-- admin.py             Approve or reject organizations and posts, manage users
|   |       `-- uploads.py           Picture upload (JPG, PNG, WEBP, max 2 MB)
|   |-- uploads/                 Uploaded pictures (created automatically, not in Git)
|   |-- database/
|   |   |-- schema.sql           MySQL schema (17 tables)
|   |   |-- seed.sql             Demo data (fictional accounts and opportunities)
|   |   `-- migrations/          Incremental updates for existing databases
|   `-- tests/                   Automated tests (pytest, use a temporary SQLite database)
|       |-- conftest.py              Shared test setup
|       `-- test_*.py                Health, auth/OTP, notifications, security, images, teams, ...
|-- frontend/                    React + Tailwind app (Vite)
|   `-- src/
|       |-- index.css            Bloom theme colours (one file re-colours every page)
|       |-- services/api.js      Calls to the backend, errors, picture upload
|       |-- pages/student/       Student pages
|       |-- components/student/  Navbar, default cover image, team leader requests
|       `-- App.jsx              Organization and admin dashboards
`-- docs/
    |-- database-schema.md       Description of every table
    `-- bloom-erd.png            Database diagram (ERD)
```
Project documents (SRS, SDS, STS, status reports) also go in `docs/`. Add a version number to the file name, e.g. `SRS_v1`.

## Who works where
Each person edits mainly their own files, which keeps merge conflicts rare.

| Member | Role | Files / folders |
|---|---|---|
| Weam Alshamrani | Backend | `backend/app/routers/auth.py`, `students.py` |
| Ghofrane Hasnaoui | Backend | `backend/app/routers/organizations.py`, `opportunities.py`, `admin.py` |
| Fatima AlSadiq | Frontend | `frontend/` (Figma designs and student pages) |
| Jana Al Ramadhan | Frontend | `frontend/` (organization and admin dashboards) |
| Fatimah Al Darwish | Database and Integration | `backend/database/`, `backend/app/models.py`, `database.py`, repository setup |
| Fajr Alsmail | QA / Documentation | `backend/tests/`, `docs/` |
| Raghad Alomari | Project Manager | `docs/`, GitHub issues and priorities |

Need a new table or column? Ask Fatimah, or open a pull request that changes both `schema.sql` and `models.py`.

## Getting started

### 1. Database (MySQL 8)
Start the MySQL service. Use MySQL Workbench or open the MySQL command-line client as root:

    mysql -u root -p

**Fresh installation only:** run `backend/database/schema.sql` and then `backend/database/seed.sql` (optional demo data). In the MySQL command-line client, use forward slashes in the path, including on Windows:

    source C:/path/to/Bloom/backend/database/schema.sql
    source C:/path/to/Bloom/backend/database/seed.sql

In Workbench, open and execute the SQL files in the same order. The schema creates the `bloom` database with 17 tables. Create the application database user if it does not already exist:

    CREATE USER 'bloom_user'@'localhost' IDENTIFIED BY 'choose-a-password';
    GRANT ALL ON bloom.* TO 'bloom_user'@'localhost';

Use the same password in the backend environment configuration. The schema and seed files are intended for a fresh database; do not rerun them over an existing populated database.

The optional seed contains 28 fictional accounts and 26 opportunities in the 13 regional capitals of Saudi Arabia, along with applications, teams and notifications. It uses a shared demo bcrypt hash. If you change the demo password, generate the corresponding hash after installing the backend dependencies and replace the `SET @pw` value in the seed file:

    python -c "import bcrypt; print(bcrypt.hashpw(b'Demo@1234', bcrypt.gensalt()).decode())"

Demo dates are fixed in the seed; some application deadlines may have passed.

**Database upgrades:** stop the application and back up the database before applying migrations. Keep the backup outside the repository. Do not drop the database or rerun the seed.

If the earlier picture columns are missing, add only the missing columns, once:

    USE bloom;
    ALTER TABLE opportunities ADD COLUMN image_url VARCHAR(255) NULL AFTER city;
    ALTER TABLE student_profiles ADD COLUMN photo_url VARCHAR(255) NULL AFTER linkedin_url;

Apply the following migrations in order, if not already applied:

1. `backend/database/migrations/001_opportunity_skills.sql` — adds the opportunity-to-skill link table (safe to run again if the table already exists).
2. `backend/database/migrations/002_organization_contact.sql` — adds `industry` and `contact_email` to organization profiles. Run only once if both columns are missing. If only one is missing, execute only the corresponding `ADD COLUMN` clause.

Use Workbench or the `source` command to run these files. Verify the updated database:

    SHOW TABLES FROM bloom;
    SHOW COLUMNS FROM bloom.organization_profiles
      WHERE Field IN ('industry', 'contact_email');

Expect 17 tables and both organization columns. New fields are optional for existing rows; contact email falls back to the account email. New installations already include these changes and do not need the migrations. The picture files in `backend/uploads/` are local; copy them separately if backing up or moving an existing database.

### 2. Backend

From the repository root (Windows Git Bash):

    cd backend
    python -m venv .venv
    source .venv/Scripts/activate
    python -m pip install -r requirements.txt
    [ -f .env ] || cp .env.example .env

For Windows PowerShell, use `.venv\\Scripts\\Activate.ps1` and `Copy-Item .env.example .env`. For macOS/Linux, activate with `source .venv/bin/activate`. Create `.env` only if you do not already have one; do not overwrite an existing configuration.

Edit `.env` before starting the server:
- `DATABASE_URL=mysql+pymysql://bloom_user:YOUR_PASSWORD@localhost:3306/bloom` (URL-encode special characters in the password).
- `JWT_SECRET_KEY=` a long random string. Create one with `python -c "import secrets; print(secrets.token_hex(32))"`. The name must be exactly `JWT_SECRET_KEY`.
- `SMTP_EMAIL` and `SMTP_APP_PASSWORD` are needed for student email verification. Use a Gmail account with 2-Step Verification enabled and an App Password from https://myaccount.google.com/apppasswords. Write the app password without spaces. Organization sign-up does not need email verification.
- `CORS_ORIGINS` is optional (comma separated). The default allows the local Vite development server.

Start the backend in its own terminal (from `backend/`):

    python -m uvicorn app.main:app --reload

Restart uvicorn after changing `.env`. Open http://localhost:8000/docs (Swagger UI). `GET /health` should return `{"status":"ok"}`.

Run all backend tests from `backend/`:

    python -m pytest -v

The tests use temporary SQLite databases rather than the live MySQL demo database and mock email delivery.

Alternative for creating empty tables: `python -m app.init_db` creates missing tables from the models in an existing configured database. It does not migrate existing columns or load demo data.

### 3. Frontend

In a separate terminal, from the repository root:

    cd frontend
    npm install
    npm run dev

Use a Node.js version compatible with the installed Vite version. If the repository contains a package lock, `npm ci` is preferred for a reproducible clean install.

Open http://localhost:5173. Requests beginning with `/api` are forwarded to port 8000 by the Vite development proxy, so start the backend first.

Run frontend tests and the production build from `frontend/`:

    node --test tests/*.test.mjs
    npm run build

The Node.js tests use the built-in test runner; no extra testing library is required. The build verifies compilation, not deployment configuration.

### How the main flows work
- **Student sign-up:** register, receive a 6-digit code by email (valid 10 minutes, 5 attempts, "Send a new code" after 1 minute), enter it, then log in. A student who is not verified cannot log in.
- **Organization sign-up:** can log in immediately, but cannot post opportunities until an admin approves the organization. A new or edited opportunity also needs admin approval before students see it.
- **Notifications:** in-app alerts cover application submissions and status changes, team requests and decisions, organization registrations, opportunity submissions and resubmissions, and approval decisions. Students can save events and set, edit or cancel reminders. Due reminders are generated when notifications are fetched; they are not background email or push notifications. Dashboards and notification counts refresh periodically while the site is open.
- **Teams:** students select an eligible opportunity to create a team, browse teams, track their join request status and accept or decline requests as a leader. Find teammates lists active students who opt in through their profiles.
- **Opportunity management:** approved organizations can create and edit opportunities with skills and interests, review applicants, and close applications without deleting the opportunity. Editing an approved opportunity requires admin reapproval. The organization can edit its industry and contact email independently of its login email.
- **Pictures:** organizations add an optional cover picture to an opportunity (a coloured default cover is shown when there is none). Students add a profile photo on their profile page. Files are saved in `backend/uploads/` and served at `/uploads/...`.
- **Security:** authenticated sessions use per-tab session storage and server-verified identity on reload. The client does not create local accounts or bypass OTP when the server is unavailable. Online logout revokes the token in the running backend and clears the tab session; offline logout clears the local session but cannot contact the server. Tokens expire after 60 minutes. The revocation list and login throttling are in memory and are cleared on backend restart. Five wrong passwords for one email block login for 15 minutes. Passwords are 8 to 20 characters (the backend also limits UTF-8 byte length).

### Demo accounts
Created by `seed.sql`. The password for all of them is the one you hashed (`Demo@1234` in the example above).

| Role | Email |
|---|---|
| Admin | `admin@bloom.test` |
| Organization | `org.riyadh@bloom.test` (one per capital, e.g. `org.dammam@bloom.test`) |
| Student | `noura.alharbi@bloom.test` |

New student accounts created through the website need a working `SMTP_EMAIL` / `SMTP_APP_PASSWORD` (see above).

## Git workflow 
| Branch | Purpose | Who changes it |
|---|---|---|
| `main` | Final, working version | Only by merging `dev` after testing |
| `dev` | Finished features combined and tested | Approved pull requests only |
| `feature/<name>` | One task, e.g. `feature/student-profile` | The member doing that task |

1. Update `dev`, then branch from it: `git checkout dev && git pull && git checkout -b feature/<name>`
2. Commit often. Messages start with a verb: `Add login endpoint`.
3. Push and open a **pull request into `dev`**. At least one teammate must review and approve it.
4. After approval, merge. At the end of each sprint, `dev` is tested and merged into `main`.

**Never commit `.env`, real credentials, tokens, personal data, uploaded pictures or database backups.**

## Reporting problems 
Open a GitHub Issue: title, description, steps to reproduce, affected module. The Project Manager sets the priority label and assigns it. The fix goes on its own branch; a tester verifies it and closes the issue. Requirement or schedule changes use the **change request** template.

## Team
Raghad Alomari (Project Manager / Team Lead) · Weam Alshamrani, Ghofrane Hasnaoui (Backend) · Fatima AlSadiq, Jana Al Ramadhan (Frontend) · Fatimah Al Darwish (Database and Integration) · Fajr Alsmail (QA / Documentation)
