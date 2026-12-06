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

## Production Deployment (Render + MongoDB Atlas — Free Tier)

1. **Create a MongoDB Atlas Cluster** (free M0 tier), create a database user, allow network access (`0.0.0.0/0` for Render), and copy your `MONGODB_URI`.
2. **Push this project to GitHub**.
3. **Deploy on Render**:
   - Go to [Render Dashboard](https://dashboard.render.com/) -> **New +** -> **Blueprint** (or **Web Service**).
   - Connect your GitHub repository — Render detects `render.yaml` automatically.
   - Set environment variables:
     - `MONGODB_URI`: your Atlas connection string
     - `GEMINI_API_KEY` or `OPENAI_API_KEY` *(optional — works with built-in NLP engine even if omitted, or users can enter a key in the UI's AI Settings modal)*
   - Click **Apply / Deploy**. Express automatically serves the built `client/dist` React app and `/api/*` endpoints from a single URL.

### Docker Deployment

```bash
docker build -t researchmate .
docker run -p 5000:5000 -e MONGODB_URI="your-mongodb-uri" -e JWT_SECRET="your-secret" researchmate
```
