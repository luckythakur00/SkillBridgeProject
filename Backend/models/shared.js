// Small schemas and validators used by several models.
import mongoose from 'mongoose';
import { SKILL_LEVELS, SKILL_TYPES } from '../config/constants.js';

export const required = (label) => [true, `${label} is required.`];
export const oneOf = (values, label) => ({ values, message: `Choose a valid ${label}.` });

export const webLink = {
  type: String,
  trim: true,
  default: '',
  match: [/^https?:\/\/\S+$/i, 'Enter a link starting with https://'],
};
export const phoneNumber = {
  type: String,
  trim: true,
  default: '',
  match: [/^\+?[\d\s()-]{7,20}$/, 'Enter a valid phone number.'],
};

export const requiredSkillSchema = new mongoose.Schema({
  name: { type: String, required: required('Skill name'), trim: true },
  type: { type: String, enum: SKILL_TYPES, default: 'TECHNICAL' },
  level: { type: String, enum: SKILL_LEVELS, default: 'INTERMEDIATE' },
}, { _id: false });

// Details of an uploaded resume. The file itself is in the Document collection.
export const resumeSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
  fileName: String,
  fileSize: Number,
  uploadedAt: Date,
}, { _id: false });

// Lets us call .populate('organization') while organizationId stays a plain ID.
export const link = (ref, localField) => ({ ref, localField, foreignField: '_id', justOne: true });
