import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    domain: { type: String, default: 'Computer Science', trim: true },
    description: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

export const Project = mongoose.model('Project', projectSchema);
