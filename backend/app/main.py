import os

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from .routers import admin, auth, opportunities, organizations, students, uploads

app = FastAPI(title="Bloom API")

# Which websites may call the API from a browser. The Vite dev server already
# proxies /api, so this only matters if the frontend is opened another way.
# Set CORS_ORIGINS in .env to a comma separated list to change it.
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# One router file per feature area, so teammates do not edit the same file.
app.include_router(auth.router)
app.include_router(students.router)
app.include_router(organizations.router)
app.include_router(opportunities.router)
app.include_router(admin.router)
app.include_router(uploads.router)

# Uploaded pictures are public files.
app.mount("/uploads", StaticFiles(directory=uploads.UPLOAD_DIR), name="uploads")


@app.get("/health")
def health():
    """Quick check that the server runs. Swagger UI: http://localhost:8000/docs"""
    return {"status": "ok"}
