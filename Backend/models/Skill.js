import mongoose from 'mongoose';
import { SKILL_TYPES } from '../config/constants.js';

// The list of known skills, used for suggestions.
const skillSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  type: { type: String, enum: SKILL_TYPES, required: true },
  category: String,
});

export default mongoose.model('Skill', skillSchema);
