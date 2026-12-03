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
|   |   `-- routers/             API endpoints, one file per area
|   |       |-- auth.py              Register, log in, email verification
|   |       |-- students.py          Student profiles, applications, calendar, teams
|   |       |-- organizations.py     Organization profiles and received applications
|   |       |-- opportunities.py     Create, list, search and filter opportunities
|   |       `-- admin.py             Approve or reject organizations and posts
|   |-- database/
|   |   |-- schema.sql           MySQL schema (16 tables)
|   |   `-- seed.sql             Demo data (fictional accounts and opportunities)
|   `-- tests/
|       `-- test_health.py       Automated tests (pytest)
|-- frontend/                    React + Tailwind app (Vite)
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
- `SMTP_EMAIL` and `SMTP_APP_PASSWORD` are needed only for the student email verification code.

Restart uvicorn after changing `.env`; it does not reload it by itself.

Open http://localhost:8000/docs (Swagger UI). `GET /health` should return `{"status":"ok"}`.

Run the tests (from `backend/`): `python -m pytest`

Alternative to running `schema.sql`: `python -m app.init_db` creates the tables from the models.

### 3. Frontend
    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. Requests that start with `/api` are forwarded to the backend on port 8000 (see `frontend/vite.config.js`), so start the backend first.

### Demo accounts
Created by `seed.sql`. The password for all of them is the one you hashed (`Demo@1234` in the example above).

| Role | Email |
|---|---|
| Admin | `admin@bloom.test` |
| Organization | `org.riyadh@bloom.test` (one per capital, e.g. `org.dammam@bloom.test`) |
| Student | `noura.alharbi@bloom.test` |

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
