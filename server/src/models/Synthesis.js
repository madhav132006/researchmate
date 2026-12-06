import mongoose from 'mongoose';

const comparisonRowSchema = new mongoose.Schema(
  {
    paperTitle: String,
    focus: String,
    methodology: String,
    keyOutcome: String,
    limitations: String,
  },
  { _id: false }
);

const synthesisSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    paperIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Paper' }],
    title: { type: String, required: true, trim: true },
    narrative: { type: String, required: true },
    thematicClusters: { type: [String], default: [] },
    comparisonMatrix: { type: [comparisonRowSchema], default: [] },
    crossPaperGaps: { type: [String], default: [] },
    verified: { type: Boolean, default: false },
    provider: { type: String, default: '' },
    processingMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Synthesis = mongoose.model('Synthesis', synthesisSchema);
