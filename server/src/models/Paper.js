import mongoose from 'mongoose';

const gapItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    evidenceFromPaper: { type: String, default: '' },
    suggestedDirection: { type: String, default: '' },
  },
  { _id: false }
);

const paperSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true },
    authors: { type: [String], default: [] },
    year: { type: String, default: '' },
    venue: { type: String, default: '' },
    doi: { type: String, default: '' },
    fileName: { type: String, default: 'pasted-text.txt' },
    fileType: { type: String, default: 'text/plain' },
    fileSize: { type: Number, default: 0 },
    pageCount: { type: Number, default: 1 },
    wordCount: { type: Number, default: 0 },
    chunkCount: { type: Number, default: 1 },
    cleanedText: { type: String, required: true },
    sections: {
      abstract: { type: String, default: '' },
      introduction: { type: String, default: '' },
      methodology: { type: String, default: '' },
      results: { type: String, default: '' },
      limitations: { type: String, default: '' },
      conclusion: { type: String, default: '' },
      references: { type: String, default: '' },
    },
    summary: {
      overview: { type: String, default: '' },
      objective: { type: String, default: '' },
      methodology: { type: String, default: '' },
      keyFindings: { type: String, default: '' },
      limitations: { type: String, default: '' },
      conclusion: { type: String, default: '' },
      processingMs: { type: Number, default: 0 },
      provider: { type: String, default: '' },
      verified: { type: Boolean, default: false },
      verifiedAt: { type: Date },
    },
    insights: {
      keywords: { type: [String], default: [] },
      datasetsOrMetrics: { type: [String], default: [] },
      takeaways: { type: [String], default: [] },
      topicTags: { type: [String], default: [] },
      processingMs: { type: Number, default: 0 },
      provider: { type: String, default: '' },
    },
    researchGaps: {
      gaps: { type: [gapItemSchema], default: [] },
      disclaimer: {
        type: String,
        default:
          'Exploratory AI suggestions bounded by uploaded document content. Verify against original paper and wider scholarly literature.',
      },
      processingMs: { type: Number, default: 0 },
      provider: { type: String, default: '' },
      verified: { type: Boolean, default: false },
    },
    citations: {
      ieee: { type: String, default: '' },
      apa: { type: String, default: '' },
      mla: { type: String, default: '' },
      bibtex: { type: String, default: '' },
      verified: { type: Boolean, default: false },
      verificationNote: { type: String, default: '' },
    },
    pipelineMetrics: {
      ingestionMs: { type: Number, default: 0 },
      lastTaskMs: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

export const Paper = mongoose.model('Paper', paperSchema);
