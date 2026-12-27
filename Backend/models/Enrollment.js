import mongoose from 'mongoose';
import { link } from './shared.js';

const enrollmentSchema = new mongoose.Schema({
  programId: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
  candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate', required: true },
  status: { type: String, enum: ['ENROLLED', 'COMPLETED', 'CANCELLED'], default: 'ENROLLED' },
  progress: { type: Number, default: 0 },
  enrolledAt: { type: Date, default: Date.now },
});
enrollmentSchema.index({ programId: 1, candidateId: 1 }, { unique: true });
enrollmentSchema.virtual('program', link('Program', 'programId'));
enrollmentSchema.virtual('candidate', link('Candidate', 'candidateId'));

export default mongoose.model('Enrollment', enrollmentSchema);
