import express from 'express';
import { Synthesis } from '../models/Synthesis.js';
import { Paper } from '../models/Paper.js';
import { requireAuth } from '../middleware/auth.js';
import { runLiteratureReview } from '../services/aiService.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.projectId) filter.projectId = req.query.projectId;
    const syntheses = await Synthesis.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ syntheses });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/literature-review', async (req, res) => {
  try {
    const { projectId, paperIds, title } = req.body;
    if (!projectId || !Array.isArray(paperIds) || paperIds.length === 0) {
      return res.status(400).json({ error: 'projectId and at least one paperId are required.' });
    }

    const papers = await Paper.find({
      _id: { $in: paperIds },
      userId: req.user._id,
      projectId,
    }).lean();
    if (papers.length === 0) {
      return res.status(404).json({ error: 'No matching papers found.' });
    }

    const aiOverride = {
      provider: req.headers['x-ai-provider'] || undefined,
      apiKey: req.headers['x-ai-key'] || undefined,
      model: req.headers['x-ai-model'] || undefined,
    };

    const result = await runLiteratureReview(
      papers,
      title?.trim() || `Literature Review (${papers.length} Studies)`,
      aiOverride
    );

    const synthesis = await Synthesis.create({
      userId: req.user._id,
      projectId,
      paperIds: papers.map((p) => p._id),
      title: result.title,
      narrative: result.narrative,
      thematicClusters: result.thematicClusters,
      comparisonMatrix: result.comparisonMatrix,
      crossPaperGaps: result.crossPaperGaps,
      provider: result.provider,
      processingMs: result.processingMs,
    });

    res.status(201).json({ synthesis });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/verify', async (req, res) => {
  try {
    const synthesis = await Synthesis.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { verified: Boolean(req.body.verified) } },
      { new: true }
    );
    if (!synthesis) return res.status(404).json({ error: 'Synthesis not found.' });
    res.json({ synthesis });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Synthesis.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) return res.status(404).json({ error: 'Synthesis not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
