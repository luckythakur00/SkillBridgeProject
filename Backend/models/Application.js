import mongoose from 'mongoose';
import { APPLICATION_STATUSES } from '../config/constants.js';
import { link, required, resumeSchema } from './shared.js';

const { ObjectId } = mongoose.Schema.Types;

const timelineSchema = new mongoose.Schema({ status: String, at: Date, note: { type: String, default: null } }, { _id: false });

const interviewSchema = new mongoose.Schema({
  scheduledAt: { type: Date, required: required('Interview time') },
  mode: { type: String, enum: ['VIDEO', 'PHONE', 'IN_PERSON'], required: required('Interview mode') },
  details: { type: String, default: '' },
}, { _id: false });

const internshipRecordSchema = new mongoose.Schema({
  progress: { type: Number, default: 0 },
  startedAt: Date,
  completedAt: { type: Date, default: null },
  updates: [new mongoose.Schema({
    note: { type: String, required: required('Feedback') },
    mentorName: { type: String, default: '' },
    progress: Number,
    at: Date,
  })],
}, { _id: false });

const applicationSchema = new mongoose.Schema({
  opportunityId: { type: ObjectId, ref: 'Opportunity', required: true, index: true },
  candidateId: { type: ObjectId, ref: 'Candidate', required: true },
  status: { type: String, enum: APPLICATION_STATUSES, default: 'APPLIED' },
  coverNote: { type: String, default: '' },
  resume: { type: resumeSchema, default: null }, // A copy of the resume details at the time of applying.
  matchScore: Number,
  timeline: [timelineSchema],
  interview: { type: interviewSchema, default: null },
  internshipRecord: { type: internshipRecordSchema, default: null },
  recruiterNote: { type: String, default: '' },
}, { timestamps: { createdAt: 'appliedAt', updatedAt: 'updatedAt' } });

// A candidate can apply only once to each opportunity.
applicationSchema.index({ candidateId: 1, opportunityId: 1 }, { unique: true });
applicationSchema.virtual('opportunity', link('Opportunity', 'opportunityId'));
applicationSchema.virtual('candidate', link('Candidate', 'candidateId'));

export default mongoose.model('Application', applicationSchema);
