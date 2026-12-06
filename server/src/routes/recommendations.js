import express from 'express';
import { Paper } from '../models/Paper.js';
import { requireAuth } from '../middleware/auth.js';
import { searchOpenAlexPapers, verifyCitationInCrossref } from '../services/scholarService.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    let query = (req.query.query || '').trim();
    if (!query && req.query.paperId) {
      const paper = await Paper.findOne({ _id: req.query.paperId, userId: req.user._id }).lean();
      if (paper) {
        const keywords = (paper.insights?.keywords || []).slice(0, 4).join(' ');
        query = keywords || paper.title;
      }
    }
    if (!query) {
      return res.json({ query: '', source: 'none', results: [] });
    }
    const data = await searchOpenAlexPapers(query, 6);
    res.json({ query, ...data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/verify-citation', async (req, res) => {
  try {
    const { doi, title } = req.body;
    if (!doi && !title) {
      return res.status(400).json({ error: 'Provide a DOI or paper title to verify against Crossref.' });
    }
    const result = await verifyCitationInCrossref({ doi, title });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
