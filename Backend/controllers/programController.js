import Enrollment from '../models/Enrollment.js';
import Program from '../models/Program.js';
import { PROGRAM_GROUPS } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { activeFilter, contains, notify, notifyRecruiter, pick, postingState, sameId } from '../utils/helpers.js';
import { serializeProgram, serializePrograms, withOrganization } from '../utils/serializers.js';

const FIELDS = ['type', 'title', 'description', 'audience', 'skills', 'mode', 'location', 'startDate', 'deadline', 'duration', 'fee', 'seats', 'stipendNote', 'status'];

async function findProgram(id) {
  const program = await Program.findById(id);
  if (!program) throw new ApiError(404, 'Program not found.');
  return program;
}

async function findOwnProgram(req) {
  const program = await findProgram(req.params.id);
  if (!sameId(program.organizationId, req.organization._id)) {
    throw new ApiError(403, 'This program belongs to another organization.');
  }
  return program;
}

export async function listPrograms(req, res) {
  const { q, type, group, audience } = req.query;
  const conditions = [activeFilter()];
  if (type) conditions.push({ type: String(type) });
  if (Object.hasOwn(PROGRAM_GROUPS, group ?? '')) conditions.push({ type: { $in: PROGRAM_GROUPS[group] } });
  if (audience) conditions.push({ audience: String(audience) });
  if (q) conditions.push({ $or: [{ title: contains(q) }, { skills: contains(q) }] });

  const programs = await Program.find({ $and: conditions }).sort('startDate').populate(withOrganization);
  res.json(await serializePrograms(programs, req.candidate));
}

// ---------- Recruiter ----------

export async function myPrograms(req, res) {
  const programs = await Program.find({ organizationId: req.organization._id }).sort('-createdAt').populate(withOrganization);
  res.json(await serializePrograms(programs));
}

export async function createProgram(req, res) {
  const program = await Program.create({ ...pick(req.body, FIELDS), organizationId: req.organization._id });
  res.status(201).json(await serializeProgram(program));
}

export async function updateProgram(req, res) {
  const program = await findOwnProgram(req);
  // The form leaves out stipendNote when it was cleared.
  program.set({ stipendNote: undefined, ...pick(req.body, FIELDS) });
  await program.save();
  res.json(await serializeProgram(program));
}

export async function deleteProgram(req, res) {
  const program = await findOwnProgram(req);
  const enrollments = await Enrollment.find({ programId: program._id }).populate('candidate', 'userId');
  for (const { candidate } of enrollments) {
    if (candidate) await notify(candidate.userId, 'PROGRAM', 'Program cancelled', `${program.title} is no longer running.`, '/candidate/learning');
  }
  await Enrollment.deleteMany({ programId: program._id });
  await program.deleteOne();
  res.json({ success: true });
}

export async function enrollees(req, res) {
  const program = await findOwnProgram(req);
  res.json(await Enrollment.find({ programId: program._id }).sort('enrolledAt').populate('candidate', 'fullName headline category'));
}

// ---------- Candidate ----------

export async function myEnrollments(req, res) {
  const enrollments = await Enrollment.find({ candidateId: req.candidate._id });
  const programs = await Program.find({ _id: { $in: enrollments.map((e) => e.programId) } }).sort('startDate').populate(withOrganization);
  const serialized = await serializePrograms(programs, req.candidate);
  res.json(serialized.map((program) => {
    const enrollment = enrollments.find((e) => sameId(e.programId, program.id));
    return { ...enrollment.toJSON(), program };
  }));
}

export async function enroll(req, res) {
  const { candidate } = req;
  const program = await findProgram(req.params.id);
  if (postingState(program) !== 'ACTIVE') throw new ApiError(409, 'Registration for this program has closed.');
  const ids = { programId: program._id, candidateId: candidate._id };
  if (await Enrollment.exists(ids)) throw new ApiError(409, 'You are already registered for this program.');
  if ((await Enrollment.countDocuments({ programId: program._id })) >= program.seats) {
    throw new ApiError(409, 'This program is full.');
  }

  const enrollment = await Enrollment.create(ids);
  await notifyRecruiter(program.organizationId, 'PROGRAM', 'New registration',
    `${candidate.fullName} registered for ${program.title}.`, '/recruiter/programs');
  res.status(201).json({ ...enrollment.toJSON(), program: await serializeProgram(program, candidate) });
}

export async function unenroll(req, res) {
  await Enrollment.deleteOne({ programId: req.params.id, candidateId: req.candidate._id });
  res.json({ success: true });
}
