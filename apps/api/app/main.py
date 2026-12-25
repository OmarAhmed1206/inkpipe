import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import FRONTEND_ORIGINS
from .database import Base, SessionLocal, engine
from .models import Recipe, Team, User
from .routes import auth, billing, recipes, teams, usage


def _seed_public_recipes():
    db = SessionLocal()
    try:
        if db.query(Recipe).filter(Recipe.is_public.is_(True)).count() > 0:
            return
        seeds = [
            Recipe(
                slug="invoice-pack-cleaner",
                title="Invoice Pack Cleaner",
                description="Stamp approval date, number pages, erase hidden metadata, and auto-rename invoices.",
                category="Finance",
                is_public=True,
                fork_count=142,
                run_count=1420,
                nodes_json=[
                    {"type": "stamp", "label": "Stamp Text", "enabled": True, "config": {"text": "APPROVED · {{date}}", "xMm": 105, "yMm": 18, "fontSize": 12, "color": "#0d9488", "opacity": 0.95, "applyTo": "first"}},
                    {"type": "pageNumbers", "label": "Page Numbers", "enabled": True, "config": {"format": "Page {{page}} of {{total}}", "position": "bottom-right", "fontSize": 9, "marginMm": 10}},
                    {"type": "metadata", "label": "Clean Metadata", "enabled": True, "config": {"stripAll": True, "title": "Approved Invoice Packet"}},
                    {"type": "rename", "label": "Dynamic Rename", "enabled": True, "config": {"template": "INV_{{date}}_{{index}}_{{name}}"}},
                ],
            ),
            Recipe(
                slug="university-lab-report",
                title="Uni Lab Submission Pack",
                description="Combine lab sections into one clean PDF with a neat header stamp and page numbers.",
                category="University",
                is_public=True,
                fork_count=98,
                run_count=980,
                nodes_json=[
                    {"type": "merge", "label": "Merge All", "enabled": True, "config": {"outputName": "Lab_Submission_{{date}}"}},
                    {"type": "stamp", "label": "Stamp Text", "enabled": True, "config": {"text": "SUBMITTED {{date}}", "xMm": 105, "yMm": 14, "fontSize": 10, "color": "#1e293b", "opacity": 0.85, "applyTo": "all"}},
                    {"type": "pageNumbers", "label": "Page Numbers", "enabled": True, "config": {"format": "{{page}} / {{total}}", "position": "bottom-center", "fontSize": 9, "marginMm": 10}},
                ],
            ),
            Recipe(
                slug="confidential-contract",
                title="Confidential Contract Guard",
                description="Add a diagonal CONFIDENTIAL watermark, erase hidden author details, and rename cleanly.",
                category="Legal",
                is_public=True,
                fork_count=71,
                run_count=710,
                nodes_json=[
                    {"type": "watermark", "label": "Watermark", "enabled": True, "config": {"text": "CONFIDENTIAL", "fontSize": 48, "opacity": 0.14, "angle": -38, "color": "#dc2626"}},
                    {"type": "metadata", "label": "Clean Metadata", "enabled": True, "config": {"stripAll": True, "title": "Confidential Draft"}},
                    {"type": "rename", "label": "Dynamic Rename", "enabled": True, "config": {"template": "CONF_{{name}}_{{date}}"}},
                ],
            ),
        ]
        db.add_all(seeds)
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _seed_public_recipes()
    yield


app = FastAPI(
    title="Inkpipe API",
    version="1.0.0",
    description="Lightweight backend for Inkpipe auth, cloud-synced recipes, 5-seat teams, and billing webhooks. Zero user PDFs ever touch this server.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(recipes.router)
app.include_router(teams.router)
app.include_router(billing.router)
app.include_router(usage.router)


@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
    response.headers["X-Process-Time-ms"] = str(elapsed_ms)
    return response


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok", "service": "inkpipe-api", "version": "2.0.0", "pdfs_stored": 0}


@app.get("/v1/stats", tags=["Health"])
def stats():
    db = SessionLocal()
    try:
        return {
            "users": db.query(User).count(),
            "teams": db.query(Team).count(),
            "recipes_total": db.query(Recipe).count(),
            "recipes_public": db.query(Recipe).filter(Recipe.is_public.is_(True)).count(),
            "pdfs_stored": 0,
        }
    finally:
        db.close()
