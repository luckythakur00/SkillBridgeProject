import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Candidate from '../models/Candidate.js';
import Organization from '../models/Organization.js';
import Opportunity from '../models/Opportunity.js';
import SavedOpportunity from '../models/SavedOpportunity.js';
import Application from '../models/Application.js';
import Program from '../models/Program.js';
import Enrollment from '../models/Enrollment.js';
import AssessmentResult from '../models/AssessmentResult.js';
import Notification from '../models/Notification.js';
import Document from '../models/Document.js';
import { ApiError } from '../utils/ApiError.js';
import { pick } from '../utils/helpers.js';

// The user object sent to the frontend. The password is never included.
function serializeUser(user, candidate, organization) {
  const { id, name, email, role, status, preferences, organizationId, createdAt } = user;
  const result = { id, name, email, role, status, preferences, createdAt };
  if (role === 'CANDIDATE') {
    return { ...result, candidateId: candidate?.id, category: candidate?.category };
  }
  return { ...result, organizationId, organizationType: organization?.type, organizationName: organization?.name };
}

function createToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new ApiError(400, 'Use a password with at least 8 characters.');
  }
  return bcrypt.hash(password, 10);
}

export async function register(req, res) {
  const { role, name, email, password, category, organizationName, organizationType } = req.body;
  if (!['CANDIDATE', 'RECRUITER'].includes(role)) throw new ApiError(400, 'Choose a valid account type.');
  if (await User.exists({ email: String(email).trim().toLowerCase() })) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const user = new User({ role, name, email, password: await hashPassword(password) });
  let candidate;
  let organization;

  // Check the profile first, so a mistake never leaves an account without a profile.
  if (role === 'CANDIDATE') {
    candidate = new Candidate({ userId: user._id, category, fullName: name, email: user.email });
    await candidate.validate();
  } else {
    organization = new Organization({ name: organizationName, type: organizationType, contactEmail: user.email });
    await organization.validate();
    user.organizationId = organization._id;
  }
  await user.save();
  await (candidate ?? organization).save();

  res.status(201).json({ token: createToken(user), user: serializeUser(user, candidate, organization) });
}

export async function login(req, res) {
  const { email, password, role } = req.body;
  const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+password');
  const correct = user && (await bcrypt.compare(String(password), user.password));
  if (!correct) throw new ApiError(401, 'Incorrect email or password.');
  if (user.status !== 'ACTIVE') throw new ApiError(403, 'This account is suspended.');
  if (role && user.role !== role) {
    const actual = user.role === 'CANDIDATE' ? 'Candidate' : 'Recruiter';
    throw new ApiError(403, `This is a ${actual} account. Please use the ${actual} login.`);
  }

  const candidate = await Candidate.findOne({ userId: user._id });
  const organization = await Organization.findById(user.organizationId);
  res.json({ token: createToken(user), user: serializeUser(user, candidate, organization) });
}

export function me(req, res) {
  res.json(serializeUser(req.user, req.candidate, req.organization));
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(String(currentPassword), user.password))) {
    const message = 'Your current password is incorrect.';
    throw new ApiError(400, message, { currentPassword: message });
  }
  user.password = await hashPassword(newPassword);
  await user.save();
  res.json({ success: true });
}

// A reset link is signed with the current password hash as part of the secret,
// so it stops working as soon as the password has been changed.
const resetSecret = (user) => process.env.JWT_SECRET + user.password;

export async function forgotPassword(req, res) {
  const user = await User.findOne({ email: String(req.body.email).trim().toLowerCase() }).select('+password');
  if (user) {
    const token = jwt.sign({ sub: user.id }, resetSecret(user), { expiresIn: '30m' });
    const link = `${process.env.CLIENT_URL.split(',')[0]}/reset-password?token=${token}`;
    // TODO: send this link by email. Until then it is printed in the terminal during development.
    if (process.env.NODE_ENV !== 'production') console.log(`Password reset link for ${user.email}:\n${link}`);
  }
  // Always the same answer, so nobody can find out which emails have an account.
  res.json({ success: true });
}

export async function resetPassword(req, res) {
  const { token, newPassword } = req.body;
  const invalid = new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');

  const userId = jwt.decode(String(token))?.sub;
  if (!userId) throw invalid;
  const user = await User.findById(String(userId)).select('+password');
  if (!user) throw invalid;
  try {
    jwt.verify(token, resetSecret(user));
  } catch {
    throw invalid;
  }
  user.password = await hashPassword(newPassword);
  await user.save();
  res.json({ success: true });
}

export async function updatePreferences(req, res) {
  const changes = pick(req.body, ['emailApplications', 'emailOpportunities', 'emailPrograms']);
  Object.assign(req.user.preferences, changes);
  await req.user.save();
  me(req, res);
}

export async function deleteAccount(req, res) {
  const { user, candidate, organization } = req;
  if (candidate) {
    const own = { candidateId: candidate._id };
    await Promise.all([
      Application.deleteMany(own),
      Enrollment.deleteMany(own),
      SavedOpportunity.deleteMany(own),
      AssessmentResult.deleteMany(own),
      Document.deleteMany(own),
    ]);
    await candidate.deleteOne();
  } else {
    const own = { organizationId: organization._id };
    await Opportunity.updateMany(own, { status: 'CLOSED' });
    await Program.updateMany(own, { status: 'CLOSED' });
  }
  await Notification.deleteMany({ userId: user._id });
  await user.deleteOne();
  res.json({ success: true });
}
