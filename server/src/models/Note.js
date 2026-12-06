import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    paperId: { type: mongoose.Schema.Types.ObjectId, ref: 'Paper', default: null },
    topic: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    kind: {
      type: String,
      enum: ['topic-note', 'academic-draft'],
      default: 'topic-note',
    },
    draftType: { type: String, default: '' },
    verified: { type: Boolean, default: false },
    provider: { type: String, default: 'manual' },
    processingMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Note = mongoose.model('Note', noteSchema);
