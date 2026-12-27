import mongoose from 'mongoose';
import { SKILL_LEVELS } from '../config/constants.js';
import { link } from './shared.js';

const assessmentResultSchema = new mongoose.Schema({
  assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
  candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate', required: true, index: true },
  score: Number,
  level: { type: String, enum: SKILL_LEVELS },
  correctCount: Number,
  totalQuestions: Number,
  takenAt: { type: Date, default: Date.now },
});
assessmentResultSchema.virtual('assessment', link('Assessment', 'assessmentId'));

export default mongoose.model('AssessmentResult', assessmentResultSchema);
