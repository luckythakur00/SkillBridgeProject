import mongoose from 'mongoose';
import { CATEGORIES, PROGRAM_GROUPS, WORK_MODES } from '../config/constants.js';
import { link, required } from './shared.js';

const feeSchema = new mongoose.Schema({ amount: { type: Number, min: 0 }, currency: { type: String, default: 'INR' } }, { _id: false });

// Trainings, workshops, mentorships, research and other collaborations.
const programSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  type: { type: String, enum: [...PROGRAM_GROUPS.LEARNING, ...PROGRAM_GROUPS.COLLABORATION], required: required('Type') },
  title: { type: String, required: required('Title'), trim: true },
  description: { type: String, required: required('Description') },
  audience: {
    type: [{ type: String, enum: CATEGORIES }],
    validate: [(audience) => audience.length > 0, 'Choose at least one audience.'],
  },
  skills: [String],
  mode: { type: String, enum: WORK_MODES, required: required('Format') },
  location: { type: String, required: required('Location') },
  startDate: { type: Date, required: required('Start date') },
  deadline: { type: Date, required: required('Registration deadline') },
  duration: { type: String, required: required('Duration') },
  fee: { type: feeSchema, default: null }, // null means free
  seats: { type: Number, required: required('Seats'), min: 1, max: 10000 },
  stipendNote: String,
  status: { type: String, enum: ['ACTIVE', 'CLOSED'], default: 'ACTIVE' },
}, { timestamps: true });

programSchema.virtual('organization', link('Organization', 'organizationId'));

export default mongoose.model('Program', programSchema);
