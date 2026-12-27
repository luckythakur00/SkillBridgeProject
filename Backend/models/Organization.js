import mongoose from 'mongoose';
import { ORGANIZATION_TYPES } from '../config/constants.js';
import { oneOf, phoneNumber, required, webLink } from './shared.js';

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: required('Organization name'), trim: true },
  type: { type: String, required: required('Organization type'), enum: oneOf(ORGANIZATION_TYPES, 'organization type') },
  industry: { type: String, default: '' },
  location: { type: String, default: '' },
  description: { type: String, default: '' },
  website: webLink,
  contactEmail: { type: String, default: '' },
  contactPhone: phoneNumber,
  size: { type: String, default: '' },
  foundedYear: { type: Number, min: 1800, validate: [(year) => year == null || year <= new Date().getFullYear(), 'Founded year cannot be in the future.'] },
  // The frontend sends the logo as a base64 image (up to 200 KB).
  logoUrl: { type: String, default: null, match: [/^data:image\//, 'Upload an image file.'], maxlength: [300000, 'Logo must be 200 KB or smaller.'] },
  logoColor: { type: String, default: 'bg-brand-600' },
  verificationStatus: { type: String, enum: ['UNVERIFIED', 'PENDING', 'VERIFIED'], default: 'UNVERIFIED' },
}, { timestamps: true });

export default mongoose.model('Organization', organizationSchema);
