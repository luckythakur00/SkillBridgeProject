import mongoose from 'mongoose';

// Uploaded resume files. MongoDB allows up to 16 MB per document, and resumes are limited to 5 MB.
const documentSchema = new mongoose.Schema({
  candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate', required: true, index: true },
  fileName: String,
  data: Buffer,
}, { timestamps: true });

export default mongoose.model('Document', documentSchema);
