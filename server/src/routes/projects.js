import express from 'express';
import { Project } from '../models/Project.js';
import { Paper } from '../models/Paper.js';
import { Note } from '../models/Note.js';
import { Synthesis } from '../models/Synthesis.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const projects = await Project.find({ userId: req.user._id }).sort({ updatedAt: -1 }).lean();

    const enriched = await Promise.all(
      projects.map(async (proj) => {
        const [paperCount, noteCount, synthesisCount, verifiedPaperCount] = await Promise.all([
          Paper.countDocuments({ projectId: proj._id }),
          Note.countDocuments({ projectId: proj._id }),
          Synthesis.countDocuments({ projectId: proj._id }),
          Paper.countDocuments({ projectId: proj._id, 'summary.verified': true }),
        ]);
        return { ...proj, stats: { paperCount, noteCount, synthesisCount, verifiedPaperCount } };
      })
    );

    res.json({ projects: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { title, domain, description } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ error: 'Project title is required.' });
    }
    const project = await Project.create({
      userId: req.user._id,
      title: title.trim(),
      domain: domain?.trim() || 'General Research',
      description: description?.trim() || '',
    });
    res.status(201).json({
      project: { ...project.toObject(), stats: { paperCount: 0, noteCount: 0, synthesisCount: 0, verifiedPaperCount: 0 } },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const { title, domain, description } = req.body;
    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      {
        ...(title !== undefined ? { title: title.trim() } : {}),
        ...(domain !== undefined ? { domain: domain.trim() } : {}),
        ...(description !== undefined ? { description: description.trim() } : {}),
      },
      { new: true }
    );
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    await Promise.all([
      Paper.deleteMany({ projectId: project._id }),
      Note.deleteMany({ projectId: project._id }),
      Synthesis.deleteMany({ projectId: project._id }),
    ]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
