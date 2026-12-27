import mongoose from 'mongoose';
import { requiredSkillSchema } from './shared.js';

// Career goals used on the Skill Mapping page.
const careerPathSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  nextRoles: [String],
  salaryBand: String,
  requiredSkills: [requiredSkillSchema],
});

export default mongoose.model('CareerPath', careerPathSchema);
