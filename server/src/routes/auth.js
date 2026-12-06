import express from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { Paper } from '../models/Paper.js';
import { Note } from '../models/Note.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { processUploadedDocument } from '../services/pdfParser.js';
import { buildCitations } from '../services/nlpFallback.js';
import { runInsightExtraction, runSummarization, runGapIdentification } from '../services/aiService.js';

const router = express.Router();

const SAMPLE_MANUSCRIPT = `ResearchMate: An LLM-Driven Centralized Architecture for Intelligent Academic Literature Synthesis

Abstract
The exponential growth of peer-reviewed scientific literature has intensified information overload, requiring researchers to navigate fragmented tools for document reading, note-taking, comparative synthesis, and bibliographic management. This paper presents ResearchMate, a centralized web-based intelligent research assistant engineered around a decoupled client-server architecture and Large Language Model (LLM) inference pipelines. Experimental evaluation across computer science manuscripts demonstrates substantial reductions in preliminary literature screening time from 30 minutes to under 2 minutes while enforcing human-in-the-loop citation verification guardrails.

1. Introduction
Academic inquiry depends on rigorous literature exploration and comparative evaluation across digital libraries such as IEEE Xplore, ACM Digital Library, and arXiv. Fragmented toolchains force students and researchers to switch continuously between PDF readers, word processors, and reference managers, creating cognitive friction and delaying critical synthesis.

2. Methodology
ResearchMate follows a three-tier client-server architecture (React frontend, Express/MongoDB backend, and AI/NLP inference layer) executing a six-stage pipeline: (1) Document Ingestion & Validation, (2) Text Extraction & Normalization, (3) Semantic Section Segmentation, (4) Task-Specific Prompt Conditioning, (5) LLM Inference & Structuring, and (6) Interactive Human Verification.

3. Experimental Results
Across 8-to-15-page computer science papers, automated ingestion, summarization, and keyword extraction reduced initial triage time to under 2 minutes with high structural coherence across objective, methodology, and findings cards.

4. Limitations and Future Work
Scanned PDFs without OCR layers and complex mathematical equations may experience extraction degradation. Generative models may also fabricate bibliographic metadata if unchecked, necessitating Crossref/OpenAlex verification. Future work includes real-time multi-user team workspaces, automated similarity checking, and direct digital library connectors.
`;

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, institution } = req.body;
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role: role || 'researcher',
      institution: institution || '',
    });

    await Project.create({
      userId: user._id,
      title: 'My First Literature Review',
      domain: 'Computer Science & AI',
      description: 'Default workspace for uploading and synthesizing academic papers.',
    });

    const token = signAuthToken(user);
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, institution: user.institution },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await user.verifyPassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, institution: user.institution },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/demo', async (_req, res) => {
  try {
    const demoEmail = 'demo@researchmate.edu';
    let user = await User.findOne({ email: demoEmail });

    if (!user) {
      const passwordHash = await bcrypt.hash('demo-researchmate-2026', 10);
      user = await User.create({
        name: 'Researcher (Demo)',
        email: demoEmail,
        passwordHash,
        role: 'student',
        institution: 'Chitkara University',
      });

      const project = await Project.create({
        userId: user._id,
        title: 'LLM Literature Synthesis Study',
        domain: 'Generative AI & NLP',
        description: 'Sample workspace pre-loaded with a reference manuscript so you can explore every ResearchMate feature immediately.',
      });

      const parsed = await processUploadedDocument({
        rawText: SAMPLE_MANUSCRIPT,
        title: 'ResearchMate: An LLM-Driven Centralized Architecture for Intelligent Academic Literature Synthesis',
        authors: ['Madhav', 'Sneha Sharma', 'Rabia', 'Rajat Takkar'],
        year: '2026',
        venue: 'Chitkara University Institute of Engineering and Technology',
      });

      const tempPaper = { ...parsed };
      const [summary, insights, researchGaps] = await Promise.all([
        runSummarization(tempPaper),
        runInsightExtraction(tempPaper),
        runGapIdentification(tempPaper),
      ]);

      const paper = await Paper.create({
        userId: user._id,
        projectId: project._id,
        ...parsed,
        summary,
        insights,
        researchGaps,
        citations: buildCitations(parsed),
        pipelineMetrics: { ingestionMs: parsed.ingestionMs, lastTaskMs: summary.processingMs },
      });

      await Note.create({
        userId: user._id,
        projectId: project._id,
        paperId: paper._id,
        topic: 'System Architecture',
        title: 'Three-Tier Pipeline Key Takeaways',
        content:
          '### Architecture Notes\n- **Decoupled Tiers:** React + Vite presentation layer, Express + MongoDB management layer, and modular LLM/NLP inference layer.\n- **Guardrails:** Explicit human-in-the-loop verification toggles prevent unverified AI citations from entering academic drafts.',
        kind: 'topic-note',
        provider: 'seeded',
      });
    }

    const token = signAuthToken(user);
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, institution: user.institution },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      institution: req.user.institution,
    },
  });
});

export default router;
