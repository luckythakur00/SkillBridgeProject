import Notification from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';

export async function listNotifications(req, res) {
  res.json(await Notification.find({ userId: req.user._id }).sort('-createdAt'));
}

export async function markRead(req, res) {
  const notification = await Notification.findOne({ _id: req.params.id, userId: req.user._id });
  if (!notification) throw new ApiError(404, 'Notification not found.');
  notification.read = true;
  await notification.save();
  res.json(notification);
}

export async function markAllRead(req, res) {
  await Notification.updateMany({ userId: req.user._id }, { read: true });
  res.json({ success: true });
}

export async function deleteNotification(req, res) {
  await Notification.deleteOne({ _id: req.params.id, userId: req.user._id });
  res.json({ success: true });
}
