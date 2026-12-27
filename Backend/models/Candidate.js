import mongoose from 'mongoose';
import { CATEGORIES, SKILL_LEVELS, SKILL_TYPES } from '../config/constants.js';
import { oneOf, phoneNumber, required, resumeSchema, webLink } from './shared.js';

const text = { type: String, trim: true, default: '' };
const needed = (label) => ({ type: String, trim: true, required: required(label) });

const skillSchema = new mongoose.Schema({
  name: needed('Skill name'),
  type: { type: String, enum: SKILL_TYPES, default: 'TECHNICAL' },
  level: { type: String, enum: SKILL_LEVELS, default: 'BEGINNER' },
  verified: { type: Boolean, default: false }, // Only a passed assessment sets this to true.
}, { _id: false });

const educationSchema = new mongoose.Schema({
  institution: needed('Institution'),
  degree: needed('Degree'),
  period: needed('Period'),
  score: text,
});
const experienceSchema = new mongoose.Schema({
  title: needed('Role'),
  company: needed('Organization'),
  period: needed('Period'),
  type: { type: String, trim: true, default: '' },
  description: text,
  verified: { type: Boolean, default: false }, // True for internships completed on this platform.
});
const projectSchema = new mongoose.Schema({
  title: needed('Project title'),
  description: needed('Description'),
  tags: [String],
  link: webLink,
});
const certificationSchema = new mongoose.Schema({
  name: needed('Certification'),
  issuer: needed('Issuer'),
  date: needed('Date'),
  credentialUrl: webLink,
});
const achievementSchema = new mongoose.Schema({ text: needed('Achievement') });

const candidateSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  category: { type: String, required: required('Category'), enum: oneOf(CATEGORIES, 'category') },
  fullName: needed('Full name'),
  email: { type: String, required: true },
  headline: text,
  phone: phoneNumber,
  location: text,
  bio: text,
  university: text,
  degree: text,
  graduationYear: { type: Number, min: 1960, max: 2100 },
  cgpa: text,
  department: text,
  designation: text,
  github: webLink,
  linkedin: webLink,
  portfolioPublic: { type: Boolean, default: false },
  skills: [skillSchema],
  education: [educationSchema],
  experience: [experienceSchema],
  projects: [projectSchema],
  certifications: [certificationSchema],
  achievements: [achievementSchema],
  resume: { type: resumeSchema, default: null },
}, { timestamps: true });

export default mongoose.model('Candidate', candidateSchema);
