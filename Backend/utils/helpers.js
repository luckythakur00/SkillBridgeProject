import Notification from '../models/Notification.js';
import User from '../models/User.js';

// Copies only the allowed fields, so a request can never set fields it should not.
export const pick = (source, fields) =>
  Object.fromEntries(fields.filter((field) => field in source).map((field) => [field, source[field]]));

// Builds a case-insensitive search. Special characters are escaped, so "C++" works.
const escapeRegex = (text) => String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const contains = (text) => new RegExp(escapeRegex(text), 'i');
export const equalsIgnoreCase = (text) => new RegExp(`^${escapeRegex(text)}$`, 'i');

export const sameId = (a, b) => String(a) === String(b);

export function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

// A posting or program is CLOSED by its owner, or EXPIRED after its deadline day.
export function postingState({ status, deadline }) {
  if (status === 'CLOSED') return 'CLOSED';
  return deadline < startOfToday() ? 'EXPIRED' : 'ACTIVE';
}
// The same rule as a MongoDB filter.
export const activeFilter = () => ({ status: 'ACTIVE', deadline: { $gte: startOfToday() } });

export function paginate(items, query) {
  const pageSize = Math.min(Math.max(parseInt(query.pageSize) || 12, 1), 100);
  const totalPages = Math.max(Math.ceil(items.length / pageSize), 1);
  const page = Math.min(Math.max(parseInt(query.page) || 1, 1), totalPages);
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
    totalPages,
  };
}

export const notify = (userId, type, title, message, link) =>
  Notification.create({ userId, type, title, message, link });

export async function notifyRecruiter(organizationId, type, title, message, link) {
  const recruiter = await User.findOne({ organizationId });
  if (recruiter) await notify(recruiter._id, type, title, message, link);
}

const TIME_ZONE = 'Asia/Kolkata';
export const formatDate = (date, options = { dateStyle: 'medium' }) =>
  new Date(date).toLocaleString('en-IN', { timeZone: TIME_ZONE, ...options });
