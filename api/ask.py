# Vercel serverless function: serves the FastAPI RAG backend (server/app.py) at /api/ask.
# Vercel passes the original path, so the app's own "/api/ask" route matches as-is.
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "server"))

from app import app  # noqa: E402,F401  (Vercel looks for the ASGI `app` object)
