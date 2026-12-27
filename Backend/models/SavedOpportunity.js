import mongoose from 'mongoose';

const savedOpportunitySchema = new mongoose.Schema({
  candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate', required: true },
  opportunityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity', required: true },
  savedAt: { type: Date, default: Date.now },
});
savedOpportunitySchema.index({ candidateId: 1, opportunityId: 1 }, { unique: true });

export default mongoose.model('SavedOpportunity', savedOpportunitySchema);
