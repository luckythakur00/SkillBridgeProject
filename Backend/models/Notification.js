import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['APPLICATION', 'INTERVIEW', 'ASSESSMENT', 'PROGRAM', 'SYSTEM'], required: true },
  title: String,
  message: String,
  link: String, // The frontend page to open.
  read: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model('Notification', notificationSchema);
