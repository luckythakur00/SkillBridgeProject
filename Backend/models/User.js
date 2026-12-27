import mongoose from 'mongoose';
import { ROLES } from '../config/constants.js';
import { required } from './shared.js';

const userSchema = new mongoose.Schema({
  name: { type: String, required: required('Name'), trim: true },
  email: {
    type: String,
    required: required('Email'),
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
  },
  password: { type: String, required: true, select: false }, // A bcrypt hash. Never loaded by default.
  role: { type: String, enum: ROLES, required: true, immutable: true },
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', index: true }, // Recruiters only
  status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
  preferences: {
    emailApplications: { type: Boolean, default: true },
    emailOpportunities: { type: Boolean, default: true },
    emailPrograms: { type: Boolean, default: false },
  },
}, { timestamps: true });

export default mongoose.model('User', userSchema);
