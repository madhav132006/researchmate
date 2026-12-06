# ResearchMate — AI-Powered Research Assistant

**An LLM-Driven Centralized Architecture for Intelligent Academic Literature Synthesis and Research Workflow Automation**

Developed for **Team 66** — Madhav (2310991336), Sneha Sharma (2310990894), Rabia (2310990860) | Faculty Coordinator: Prof. (Dr.) Rajat Takkar, Dept. of CSE, Chitkara University Institute of Engineering and Technology, Punjab, India.

---

## Tech Stack (Report Section 14 Implementation Summary)

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite 6, Lucide React Icons |
| **Backend** | Node.js 22, Express 4, Multer (15 MB file upload validation), JWT + bcryptjs, Helmet |
| **Database** | MongoDB + Mongoose ODM (with automatic `mongodb-memory-server` fallback in local dev if `MONGODB_URI` is unset) |
| **Document Parsing** | `pdf-parse` + deterministic normalization & academic section segmentation (`.pdf`, `.txt`, `.md`) |
| **AI / NLP Layer** | Google Gemini API (`gemini-2.5-flash`), OpenAI-compatible API (`gpt-4o-mini`), + built-in deterministic extractive NLP engine fallback |
| **Scholarly APIs** | OpenAlex API (related paper recommendations) & Crossref API (citation verification) |
| **Deployment** | Render (`render.yaml`), Docker (`Dockerfile`), or any Node.js host |

---

## Implemented Mandatory Features

1. **Research Project Dashboard**: Organize papers, syntheses, and notes into project workspaces with live counts and pipeline timing metrics.
2. **Document Upload & Six-Stage Processing Pipeline**: Upload `.pdf`, `.txt`, or `.md` manuscripts (or paste text) with strict validation, whitespace normalization, and section segmentation (`Abstract`, `Introduction`, `Methodology`, `Results`, `Limitations`, `Conclusion`, `References`).
3. **Abstractive Paper Summarization**: Structured executive overview, objective, methodology, key findings, limitations, and conclusion cards.
4. **Keyword & Insight Extraction**: Domain concepts, acronyms/metrics/datasets, and empirical takeaways.
5. **Multi-Paper Literature Review Synthesis**: Compare multiple uploaded papers into a thematic narrative, side-by-side comparison matrix, and cross-paper gaps with Markdown export.
6. **Exploratory Research-Gap Identification**: Surfaces paper limitations and follow-up research directions with explicit exploratory guardrails.
7. **Citation & Reference Manager**: Formats IEEE, APA, MLA, and BibTeX references, checks Crossref metadata, and enforces human verification toggles.
8. **Topic-Wise Notes & Academic Content Drafting**: Create manual or AI-assisted notes/drafts linked to papers and export to Markdown.
9. **Research Paper Recommendations**: Discovers related literature via OpenAlex using extracted keywords.

---

## Local Development

```bash
# 1. Install dependencies
npm run install:all

# 2. (Optional) Configure environment variables
cp .env.example server/.env

# 3. Run backend (port 5000) and frontend (port 5173) in separate terminals
npm run dev:server
npm run dev:client
```

> **Note:** If `MONGODB_URI` is not set in `server/.env` during `NODE_ENV=development`, the server automatically boots a local in-memory MongoDB instance so you can test immediately. For persistent storage, set `MONGODB_URI` to your MongoDB Atlas connection string.

---

## Automated Tests

```bash
npm test
```

Covers health check, demo workspace seeding, PDF/text upload, summary/keyword/gap generation, unsupported file rejection (`.exe`), multi-paper literature review, citation verification, and topic-wise note drafting.

---

## Deployment (Vercel + Render + MongoDB Atlas — Free Tier)

The app deploys as **two services**: the React client + Express API can run as one Render service (`render.yaml`) **or** split — static frontend on **Vercel** and API on **Render**.

### Prerequisites

1. **MongoDB Atlas** (free M0): create a cluster, a database user, allow `0.0.0.0/0` in Network Access, and copy the `MONGODB_URI` connection string.
2. **Push this repo to GitHub** (`git push origin main`).

### Option A — All-in-one on Render (simplest)

1. Render Dashboard → **New +** → **Blueprint** → connect the repo. Render reads `render.yaml` automatically.
2. Set env vars: `MONGODB_URI` (required), `JWT_SECRET` (auto-generated), and optionally `GEMINI_API_KEY` / `OPENAI_API_KEY` / `AI_PROVIDER`.
3. Deploy. Express serves the built React app and `/api/*` from a single URL.

### Option B — Frontend on Vercel + API on Render

1. **API on Render**: New Web Service → same repo → set:
   - Build: `npm --prefix server install --omit=dev`
   - Start: `npm --prefix server start`
   - Env vars: `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`, optional AI keys.
   - Note the service URL, e.g. `https://researchmate-api.onrender.com`.
2. **Frontend on Vercel**: New Project → same repo → Framework preset **Vite** → set env var `VITE_API_URL=https://researchmate-api.onrender.com` → Deploy.
   - `api/` is also wired as a Vercel serverless function, so Option C below works if you prefer one Vercel project.

### Option C — Everything on Vercel

1. Vercel → New Project → import repo (root directory = repo root).
2. Env vars: `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`, optional `GEMINI_API_KEY` / `OPENAI_API_KEY`.
3. Deploy. `vercel.json` builds `server` + `client`, serves `client/dist` statically, and routes `/api/*` to the serverless Express function in `api/index.js`.

> **Note:** without `MONGODB_URI`, local dev auto-uses an in-memory MongoDB, but **production deploys require a real `MONGODB_URI`** (the server refuses to start otherwise). AI features work without API keys via the built-in extractive NLP engine, or users can enter a key in the UI's AI Settings modal.

### Docker Deployment

```bash
docker build -t researchmate .
docker run -p 5000:5000 -e MONGODB_URI="your-mongodb-uri" -e JWT_SECRET="your-secret" researchmate
```
