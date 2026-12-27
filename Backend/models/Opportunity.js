import mongoose from 'mongoose';
import { WORK_MODES } from '../config/constants.js';
import { link, required, requiredSkillSchema } from './shared.js';

const compensationSchema = new mongoose.Schema({
  min: { type: Number, min: 0 },
  max: { type: Number, min: 0 },
  currency: { type: String, enum: ['INR', 'USD', 'EUR', 'GBP', 'SGD'], default: 'INR' },
  period: { type: String, enum: ['MONTH', 'YEAR'], default: 'MONTH' },
}, { _id: false });

// Jobs and internships share one collection. "type" tells them apart.
const opportunitySchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  type: { type: String, enum: ['JOB', 'INTERNSHIP'], required: required('Type') },
  title: { type: String, required: required('Title'), trim: true },
  description: { type: String, required: required('Description') },
  responsibilities: [String],
  qualifications: [String],
  eligibility: { type: String, required: required('Eligibility') },
  requiredSkills: {
    type: [requiredSkillSchema],
    validate: [(skills) => skills.length > 0, 'Add at least one required skill.'],
  },
  location: { type: String, required: required('Location') },
  workMode: { type: String, enum: WORK_MODES, required: required('Work mode') },
  employmentType: { type: String, enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'APPRENTICESHIP', null], default: null },
  durationMonths: { type: Number, min: 1, max: 24, default: null },
  experienceLevel: { type: String, enum: ['FRESHER', 'JUNIOR', 'MID', 'SENIOR'], default: 'FRESHER' },
  compensation: { type: compensationSchema, default: null }, // null means unpaid
  openings: { type: Number, min: 1, max: 1000, default: 1 },
  deadline: { type: Date, required: required('Deadline') },
  status: { type: String, enum: ['ACTIVE', 'CLOSED'], default: 'ACTIVE' },
  featured: { type: Boolean, default: false },
  viewCount: { type: Number, default: 0 },
  deleted: { type: Boolean, default: false }, // Soft delete keeps the application history.
}, { timestamps: true });

opportunitySchema.index({ status: 1, deleted: 1, deadline: 1 });
opportunitySchema.virtual('organization', link('Organization', 'organizationId'));

export default mongoose.model('Opportunity', opportunitySchema);
