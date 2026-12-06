import express from 'express';
import { Note } from '../models/Note.js';
import { Paper } from '../models/Paper.js';
import { Project } from '../models/Project.js';
import { requireAuth } from '../middleware/auth.js';
import { runNoteOrDraftGeneration } from '../services/aiService.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.projectId) filter.projectId = req.query.projectId;
    if (req.query.kind) filter.kind = req.query.kind;
    const notes = await Note.find(filter).sort({ updatedAt: -1 }).lean();
    res.json({ notes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { projectId, paperId, topic, title, content, kind = 'topic-note', draftType = '', generate = false, instructions = '' } = req.body;
    if (!projectId || !topic?.trim()) {
      return res.status(400).json({ error: 'projectId and topic are required.' });
    }
    const project = await Project.findOne({ _id: projectId, userId: req.user._id }).select('_id');
    if (!project) {
      return res.status(404).json({ error: 'Target project not found.' });
    }

    let finalTitle = title?.trim() || topic.trim();
    let finalContent = content?.trim() || '';
    let provider = 'manual';
    let processingMs = 0;

    if (generate || !finalContent) {
      const paper = paperId ? await Paper.findOne({ _id: paperId, userId: req.user._id }).lean() : null;
      const aiOverride = {
        provider: req.headers['x-ai-provider'] || undefined,
        apiKey: req.headers['x-ai-key'] || undefined,
        model: req.headers['x-ai-model'] || undefined,
      };
      const generated = await runNoteOrDraftGeneration(
        { topic: topic.trim(), paper, kind, draftType, instructions },
        aiOverride
      );
      finalTitle = title?.trim() || generated.title;
      finalContent = generated.content;
      provider = generated.provider;
      processingMs = generated.processingMs;
    }

    const note = await Note.create({
      userId: req.user._id,
      projectId,
      paperId: paperId || null,
      topic: topic.trim(),
      title: finalTitle,
      content: finalContent,
      kind,
      draftType,
      provider,
      processingMs,
    });

    res.status(201).json({ note });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const { topic, title, content, verified } = req.body;
    const update = {};
    if (topic !== undefined) update.topic = topic.trim();
    if (title !== undefined) update.title = title.trim();
    if (content !== undefined) update.content = content;
    if (verified !== undefined) update.verified = Boolean(verified);

    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: update },
      { new: true }
    );
    if (!note) return res.status(404).json({ error: 'Note not found.' });
    res.json({ note });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Note.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) return res.status(404).json({ error: 'Note not found.' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
