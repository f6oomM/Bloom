# Bloom

Bloom is a website that helps university students find opportunities such as hackathons, internships, co-ops, volunteering and workshops. Organizations post opportunities, and an admin reviews them before students see them.

Course project for CSC 305 (Software Engineering), Imam Abdulrahman Bin Faisal University (IAU).

## Features

**Student**
- Sign up with email verification (6-digit code), log in, and manage a profile with a photo, skills and interests
- Browse, search and filter opportunities, save events and set reminders
- Apply, track applications and withdraw them
- Create or join teams, and accept or decline join requests as a team leader
- In-app notifications

**Organization**
- Register, then post and edit opportunities (with an optional cover picture) after admin approval
- Review applicants and accept or reject them
- Edit the organization profile and see notifications

**Admin**
- Approve or reject organizations and opportunities
- Manage users and see notifications

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, Tailwind CSS, Vite |
| Backend | FastAPI (Python), SQLAlchemy |
| Database | MySQL 8 |
| Security | JWT, bcrypt password hashing, email verification codes |
| Testing | pytest (backend), Node test runner (frontend) |

## Project structure

```
Bloom/
|-- backend/
|   |-- app/
|   |   |-- main.py            FastAPI app
|   |   |-- models.py          Database models
|   |   |-- database.py        Database connection
|   |   |-- notifications.py   Creates in-app notifications
|   |   `-- routers/           auth, students, organizations, opportunities, admin, uploads
|   |-- database/
|   |   |-- schema.sql         MySQL schema (17 tables)
|   |   |-- seed.sql           Demo data
|   |   `-- migrations/        Updates for existing databases
|   |-- tests/                 Automated tests
|   |-- requirements.txt
|   `-- .env.example           Template for your private .env
|-- frontend/                  React app
`-- docs/                      Project documents and database diagram
```

## Getting started

You need Python 3.10+, Node.js, and MySQL 8.

### 1. Database

Open MySQL as root (`mysql -u root -p`), then run the schema and the optional demo data. Use forward slashes in the path, even on Windows:

    source C:/path/to/Bloom/backend/database/schema.sql
    source C:/path/to/Bloom/backend/database/seed.sql

Create the application user:

    CREATE USER 'bloom_user'@'localhost' IDENTIFIED BY 'choose-a-password';
    GRANT ALL ON bloom.* TO 'bloom_user'@'localhost';

Run the schema and seed only on a new, empty database. For an older database, apply the files in `backend/database/migrations/` in order instead.

### 2. Backend

From the `backend` folder:

    python -m venv .venv
    .venv\Scripts\Activate.ps1        (Windows PowerShell)
    source .venv/bin/activate          (macOS / Linux)
    python -m pip install -r requirements.txt
    copy .env.example .env             (Windows)   or   cp .env.example .env

Edit `.env`:

| Setting | Meaning |
|---|---|
| `DATABASE_URL` | `mysql+pymysql://bloom_user:YOUR_PASSWORD@localhost:3306/bloom` |
| `JWT_SECRET_KEY` | A long random string: `python -c "import secrets; print(secrets.token_hex(32))"` |
| `SMTP_EMAIL`, `SMTP_APP_PASSWORD` | A Gmail address and its App Password (needs 2-Step Verification), used to send verification codes |
| `CORS_ORIGINS` | Optional. Comma-separated allowed origins. Default: the local Vite server |

Start the server:

    python -m uvicorn app.main:app --reload

The API runs at http://localhost:8000 and its documentation at http://localhost:8000/docs.

### 3. Frontend

In a second terminal, from the `frontend` folder:

    npm install
    npm run dev

Open http://localhost:5173. Start the backend first: the frontend forwards `/api` requests to it.

## Demo accounts

Created by `seed.sql`. All use the same demo password set in the seed file (`Demo@1234`).

| Role | Email |
|---|---|
| Admin | `admin@bloom.test` |
| Organization | `org.riyadh@bloom.test` |
| Student | `noura.alharbi@bloom.test` |

New student sign-ups through the website need the Gmail settings above.

## Running the tests

Backend (from `backend`, uses a temporary SQLite database, not your MySQL data):

    python -m pytest -v

Frontend (from `frontend`):

    node --test tests/*.test.mjs
    npm run build

## Team

| Name | Role |
|---|---|
| Raghad Alomari | Project Manager |
| Weam Alshamrani | Backend |
| Ghofrane Hasnaoui | Backend |
| Fatima AlSadiq | Frontend |
| Jana Al Ramadhan | Frontend |
| Fatimah Al Darwish | Database and Integration |
| Fajr Alsmail | QA and Documentation |
