import mongoose from 'mongoose';
import { SKILL_TYPES } from '../config/constants.js';

const questionSchema = new mongoose.Schema({
  id: String, // "q1", "q2" ...
  text: String,
  options: [String],
  answer: Number, // Index of the correct option. Never sent before the test is submitted.
}, { _id: false });

const assessmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  kind: { type: String, enum: SKILL_TYPES, required: true },
  skillName: { type: String, required: true },
  durationMinutes: Number,
  description: String,
  questions: [questionSchema],
});

export default mongoose.model('Assessment', assessmentSchema);
