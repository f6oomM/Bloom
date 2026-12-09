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
|   |   |-- schema.sql           MySQL schema (16 tables)
|   |   `-- seed.sql             Demo data (fictional accounts and opportunities)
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
Open the MySQL client and log in as root:

    mysql -u root -p

Then, inside the `mysql>` prompt (use forward slashes in the path, also on Windows):

    source C:/path/to/Bloom/backend/database/schema.sql
    source C:/path/to/Bloom/backend/database/seed.sql
    CREATE USER 'bloom_user'@'localhost' IDENTIFIED BY 'choose-a-password';
    GRANT ALL ON bloom.* TO 'bloom_user'@'localhost';
    exit

`SHOW TABLES;` should list 16 tables after `schema.sql`.

`seed.sql` is optional demo data (all fictional): 28 accounts and 26 opportunities in the 13 regional capitals of Saudi Arabia, with applications, teams and notifications. Before running it, open the file and replace `PASTE_BCRYPT_HASH_HERE` if it is still there. The hash must be made with bcrypt, for example (after step 2 below):

    python -c "import bcrypt; print(bcrypt.hashpw(b'Demo@1234', bcrypt.gensalt()).decode())"

To start over: `DROP DATABASE bloom;` and run `schema.sql` and `seed.sql` again.

**Already have the database from before the picture feature?** Add the two new columns once (do not drop your data):

    USE bloom;
    ALTER TABLE opportunities ADD COLUMN image_url VARCHAR(255) NULL AFTER city;
    ALTER TABLE student_profiles ADD COLUMN photo_url VARCHAR(255) NULL AFTER linkedin_url;

### 2. Backend
    cd backend
    python -m venv .venv
    .venv\Scripts\activate          # Windows   (Mac/Linux: source .venv/bin/activate)
    pip install -r requirements.txt
    cp .env.example .env            # Windows PowerShell: copy .env.example .env
    uvicorn app.main:app --reload

Edit `.env` before starting the server:
- `DATABASE_URL=mysql+pymysql://bloom_user:YOUR_PASSWORD@localhost:3306/bloom`
- `JWT_SECRET_KEY=` a long random string. Create one with `python -c "import secrets; print(secrets.token_hex(32))"`. The name must be exactly `JWT_SECRET_KEY`, otherwise login fails with "Authentication service is not configured".
- `SMTP_EMAIL` and `SMTP_APP_PASSWORD` are needed for the student email verification code. Without them, student sign-up shows "Unable to send verification email". Use a Gmail account with 2-Step Verification on, then create an App Password at https://myaccount.google.com/apppasswords. Write the 16 characters without spaces. Organization sign-up does not need email.
- `CORS_ORIGINS` is optional (comma separated). The default allows the Vite dev server (`http://localhost:5173`).

Restart uvicorn after changing `.env`; it does not reload it by itself.

Open http://localhost:8000/docs (Swagger UI). `GET /health` should return `{"status":"ok"}`.

Run the tests (from `backend/`): `python -m pytest -q tests`. They use a temporary SQLite file, never your MySQL data, and send no real emails.

Alternative to running `schema.sql`: `python -m app.init_db` creates the tables from the models.

### 3. Frontend
    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. Requests that start with `/api` are forwarded to the backend on port 8000 (see `frontend/vite.config.js`), so start the backend first.

### How the main flows work
- **Student sign-up:** register, receive a 6-digit code by email (valid 10 minutes, 5 attempts, "Send a new code" after 1 minute), enter it, then log in. A student who is not verified cannot log in.
- **Organization sign-up:** can log in immediately, but cannot post opportunities until an admin approves the organization. A new or edited opportunity also needs admin approval before students see it.
- **Notifications:** created when an application status changes, when someone asks to join your team, when a team leader answers, and when an admin approves or rejects an organization or opportunity. Organizations read theirs on the Notifications page.
- **Teams:** students create a team for an opportunity, others find it under Browse teams and send a request, and the team leader accepts or declines under My team.
- **Pictures:** organizations add an optional cover picture to an opportunity (a coloured default cover is shown when there is none). Students add a profile photo on their profile page. Files are saved in `backend/uploads/` and served at `/uploads/...`.
- **Security:** logout makes the token stop working immediately. Five wrong passwords for one email block login for 15 minutes (cleared when the backend restarts). Passwords are 8 to 20 characters.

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

**Never commit `.env` or any password/key.**

## Reporting problems 
Open a GitHub Issue: title, description, steps to reproduce, affected module. The Project Manager sets the priority label and assigns it. The fix goes on its own branch; a tester verifies it and closes the issue. Requirement or schedule changes use the **change request** template.

## Team
Raghad Alomari (Project Manager / Team Lead) · Weam Alshamrani, Ghofrane Hasnaoui (Backend) · Fatima AlSadiq, Jana Al Ramadhan (Frontend) · Fatimah Al Darwish (Database and Integration) · Fajr Alsmail (QA / Documentation)
ownload link in the Word submission document.

Wishing you all the best!
