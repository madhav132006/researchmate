import express from 'express';
import { Paper } from '../models/Paper.js';
import { Project } from '../models/Project.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadSingleDocument } from '../middleware/upload.js';
import { processUploadedDocument } from '../services/pdfParser.js';
import { buildCitations } from '../services/nlpFallback.js';
import { runGapIdentification, runInsightExtraction, runSummarization } from '../services/aiService.js';

const router = express.Router();
router.use(requireAuth);

function getAiOverride(req) {
  return {
    provider: req.headers['x-ai-provider'] || undefined,
    apiKey: req.headers['x-ai-key'] || undefined,
    model: req.headers['x-ai-model'] || undefined,
  };
}

router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.projectId) filter.projectId = req.query.projectId;
    const papers = await Paper.find(filter).select('-cleanedText').sort({ createdAt: -1 }).lean();
    res.json({ papers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const paper = await Paper.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!paper) return res.status(404).json({ error: 'Paper not found.' });
    res.json({ paper });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/upload', uploadSingleDocument, async (req, res) => {
  try {
    const { projectId, rawText, title, authors, year, venue, doi, autoAnalyze = 'true' } = req.body;
    if (!projectId) {
      return res.status(400).json({ error: 'projectId is required.' });
    }
    const project = await Project.findOne({ _id: projectId, userId: req.user._id });
    if (!project) {
      return res.status(404).json({ error: 'Target project not found.' });
    }
    if (!req.file && (!rawText || rawText.trim().length < 40)) {
      return res.status(400).json({
        error: 'Please upload a PDF/TXT/MD file or paste at least 40 characters of manuscript text.',
      });
    }

    const parsed = await processUploadedDocument({
      file: req.file,
      rawText,
      title,
      authors,
      year,
      venue,
      doi,
    });

    const citations = buildCitations(parsed);
    const aiOverride = getAiOverride(req);

    let summary = {};
    let insights = {};
    let researchGaps = {};
    let lastTaskMs = 0;

    if (String(autoAnalyze) !== 'false') {
      const [s, ins, gaps] = await Promise.all([
        runSummarization(parsed, aiOverride),
        runInsightExtraction(parsed, aiOverride),
        runGapIdentification(parsed, aiOverride),
      ]);
      summary = s;
      insights = ins;
      researchGaps = gaps;
      lastTaskMs = Math.max(s.processingMs || 0, ins.processingMs || 0, gaps.processingMs || 0);
    }

    const paper = await Paper.create({
      userId: req.user._id,
      projectId: project._id,
      ...parsed,
      summary,
      insights,
      researchGaps,
      citations,
      pipelineMetrics: {
        ingestionMs: parsed.ingestionMs,
        lastTaskMs,
      },
    });

    res.status(201).json({ paper });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to process uploaded document.' });
  }
});

router.post('/:id/analyze', async (req, res) => {
  try {
    const { task = 'all' } = req.body;
    const paper = await Paper.findOne({ _id: req.params.id, userId: req.user._id });
    if (!paper) return res.status(404).json({ error: 'Paper not found.' });

    const aiOverride = getAiOverride(req);
    const updates = {};
    let maxMs = 0;

    if (task === 'summary' || task === 'all') {
      const summary = await runSummarization(paper, aiOverride);
      updates.summary = { ...summary, verified: false };
      maxMs = Math.max(maxMs, summary.processingMs || 0);
    }
    if (task === 'insights' || task === 'all') {
      const insights = await runInsightExtraction(paper, aiOverride);
      updates.insights = insights;
      maxMs = Math.max(maxMs, insights.processingMs || 0);
    }
    if (task === 'gaps' || task === 'all') {
      const researchGaps = await runGapIdentification(paper, aiOverride);
      updates.researchGaps = { ...researchGaps, verified: false };
      maxMs = Math.max(maxMs, researchGaps.processingMs || 0);
    }

    updates['pipelineMetrics.lastTaskMs'] = maxMs;
    const updated = await Paper.findByIdAndUpdate(paper._id, { $set: updates }, { new: true });
    res.json({ paper: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/metadata', async (req, res) => {
  try {
    const paper = await Paper.findOne({ _id: req.params.id, userId: req.user._id });
    if (!paper) return res.status(404).json({ error: 'Paper not found.' });

    const { title, authors, year, venue, doi } = req.body;
    if (title !== undefined) paper.title = title.trim();
    if (authors !== undefined) {
      paper.authors = Array.isArray(authors)
        ? authors
        : String(authors)
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean);
    }
    if (year !== undefined) paper.year = String(year).trim();
    if (venue !== undefined) paper.venue = String(venue).trim();
    if (doi !== undefined) paper.doi = String(doi).trim();

    paper.citations = {
      ...buildCitations(paper),
      verified: paper.citations?.verified || false,
      verificationNote: paper.citations?.verificationNote || '',
    };

    await paper.save();
    res.json({ paper });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/verify', async (req, res) => {
  try {
    const { section, verified, verificationNote } = req.body;
    if (!['summary', 'researchGaps', 'citations'].includes(section)) {
      return res.status(400).json({ error: 'section must be summary, researchGaps, or citations.' });
    }

    const update = { [`${section}.verified`]: Boolean(verified) };
    if (section === 'summary') update['summary.verifiedAt'] = verified ? new Date() : null;
    if (section === 'citations' && verificationNote !== undefined) {
      update['citations.verificationNote'] = verificationNote;
    }

    const paper = await Paper.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: update },
      { new: true }
    );
    if (!paper) return res.status(404).json({ error: 'Paper not found.' });
    res.json({ paper });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Paper.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) return res.status(404).json({ error: 'Paper not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
