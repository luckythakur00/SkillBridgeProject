import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Candidate from '../models/Candidate.js';
import Organization from '../models/Organization.js';
import { ApiError } from '../utils/ApiError.js';

// Runs on every request. A valid token adds req.user, plus req.candidate or req.organization.
export async function loadUser(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return next();

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(); // Invalid or expired token: continue as a visitor.
  }

  const user = await User.findById(payload.sub);
  if (user?.status === 'ACTIVE') {
    req.user = user;
    if (user.role === 'CANDIDATE') req.candidate = await Candidate.findOne({ userId: user._id });
    else req.organization = await Organization.findById(user.organizationId);
  }
  next();
}

// Protects a route. allow() accepts any signed-in user, allow('CANDIDATE') only candidates.
export const allow = (role) => (req, res, next) => {
  if (!req.user) throw new ApiError(401, 'Please sign in to continue.');
  if (role && req.user.role !== role) {
    throw new ApiError(403, 'Your account type cannot access this resource.');
  }
  if (!req.candidate && !req.organization) throw new ApiError(404, 'Profile not found.');
  next();
};
