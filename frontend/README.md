# Bloom frontend

React + Tailwind CSS application using Vite. See the [project README](../README.md) for database setup, backend configuration, demo accounts and migration instructions.

## Local development

From this directory, with the Bloom backend and MySQL running:

    npm install
    npm run dev

Open http://localhost:5173. The local Vite proxy forwards API requests to FastAPI on port 8000.

## Verification

    node --test tests/*.test.mjs
    npm run build

The tests use Node.js's built-in test runner. `npm run lint` is also available for static analysis. The application has separate Student, Organization and Admin interfaces. Sessions are isolated per browser tab and verified by the backend on reload.
