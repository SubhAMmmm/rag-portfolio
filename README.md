# Subham Sahu, portfolio

A React (Vite) portfolio with a real retrieval-augmented generation backend.

```
 browser ──► React app ──► /api/ask ──► FastAPI
                │                         ├─ input guardrail (prompt-injection, length)
                │                         ├─ hybrid retrieval: BM25 + embeddings, fused with RRF
                │                         ├─ grounded prompt with numbered resume passages
                │                         └─ Claude, streamed back over Server-Sent Events
                └─ no backend? in-browser BM25 retrieval + Claude on claude.ai, or extractive answers
```

## Features

- Live sky: the hero shows the real sky over Bhubaneswar, computed from the sun’s elevation (dawn, golden hour, night with stars and catchable shooting stars, sea reflections), with a time-travel slider and a 24-hour time-lapse
- Konark wheel: a draggable DevOps loop with a sundial synced to the sky, ratchet sound, and carved frieze dividers
- Ask my resume anything: real RAG with guardrails, clickable citations, conversation memory, follow-up suggestions, voice input and read-aloud on claude.ai
- Try to break my production: a cluster simulation with self-healing pods, autoscaling and canary rollbacks
- Terminal (press `), command menu (Ctrl/⌘ K), x-ray mode (press X), terraform-plan skills view, chaos monkey, and a few easter eggs

## Edit your content

- `content/resume.json` is the knowledge base for the RAG and the source of contact details. Keep each passage self-contained.
- `src/lib/data.js` holds the wheel stages, work cards, skills, and `PROFILE_LINKS` (add LinkedIn and GitHub here).

## Run locally

```bash
npm install
npm run dev                       # http://localhost:5173, in-browser retrieval only

cp .env.example .env              # add GEMINI_API_KEY (and optionally EMBED_API_KEY)
cd server && pip install -r requirements.txt
uvicorn app:app --reload          # http://localhost:8000/healthz
# then start the frontend with the backend enabled
(cd mailer && npm install && npm run dev)   # contact form mailer on :8001 (Nodemailer)
VITE_RAG_API=/ npm run dev        # Vite proxies /api to :8000
```

Tests: `cd server && pip install pytest && pytest -q tests`

## Deploy

**Docker Compose (one VM):** `cp .env.example .env`, fill in keys, `docker compose up -d --build`, open http://localhost:8080.

**Split hosting:**
1. Backend: build `server/Dockerfile` (context = repo root) and run it on Azure Container Apps, AWS App Runner, Render, or Fly.io. Set `GEMINI_API_KEY`, optional `EMBED_*`, and `ALLOWED_ORIGINS=https://your-domain`.
2. Frontend: deploy the static build (`npm run build`, output `dist/`) to Vercel, Netlify, Azure Static Web Apps, or S3 + CloudFront with `VITE_RAG_API=https://your-api-domain`.

CI (`.github/workflows/ci.yml`) builds the frontend, runs backend tests, and pushes both images to GHCR on every push to `main`.

## Security notes

- API keys live only on the server. The browser never sees them.
- Per-IP rate limiting (`RATE_LIMIT_PER_5MIN`), input length limits, and a prompt-injection guardrail run before any model call.
- The model is told to answer only from retrieved passages and to treat the question and job descriptions as untrusted data.

## Deploy on Vercel (everything in one project)

The site, the RAG backend (`api/ask.py` → `server/app.py`) and the contact mailer (`api/contact.js` → `mailer/contact.js`) all run on Vercel. `vercel.json` sets the build.

1. vercel.com → Add New → Project → import this repo (framework: Vite, detected automatically).
2. Settings → Environment Variables: `GEMINI_API_KEY`, `SMTP_USER`, `SMTP_PASS`, `MAIL_TO` (optional: `GEMINI_MODEL`, `MAIL_FROM`, `EMBED_*`).
3. Deploy. Rate limits are in-memory per function instance, so they are softer than in Docker.
