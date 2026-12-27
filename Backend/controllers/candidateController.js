import Application from '../models/Application.js';
import AssessmentResult from '../models/AssessmentResult.js';
import Candidate from '../models/Candidate.js';
import Document from '../models/Document.js';
import Opportunity from '../models/Opportunity.js';
import Skill from '../models/Skill.js';
import { ApiError } from '../utils/ApiError.js';
import { contains, equalsIgnoreCase, paginate, pick, sameId } from '../utils/helpers.js';
import { CANDIDATE_SUMMARY, forRecruiter } from '../utils/serializers.js';
import { computeMatch } from '../utils/skillMatch.js';

const PROFILE_FIELDS = ['fullName', 'headline', 'phone', 'location', 'university', 'degree', 'graduationYear', 'cgpa', 'department', 'designation', 'github', 'linkedin', 'bio', 'category', 'portfolioPublic'];

// Profile sections, and the fields a candidate may fill in. "verified" is left out on purpose.
const SECTIONS = {
  education: ['institution', 'degree', 'period', 'score'],
  experience: ['title', 'company', 'period', 'type', 'description'],
  projects: ['title', 'description', 'tags', 'link'],
  certifications: ['name', 'issuer', 'date', 'credentialUrl'],
  achievements: ['text'],
};

// ---------- My profile (candidate) ----------

export function getProfile(req, res) {
  res.json(req.candidate);
}

export async function updateProfile(req, res) {
  const { candidate, user } = req;
  candidate.set(pick(req.body, PROFILE_FIELDS));
  await candidate.save();
  if (user.name !== candidate.fullName) {
    user.name = candidate.fullName;
    await user.save();
  }
  res.json(candidate);
}

function getSection(req) {
  const { section } = req.params;
  if (!Object.hasOwn(SECTIONS, section)) throw new ApiError(404, 'Profile section not found.');
  return { list: req.candidate[section], values: pick(req.body, SECTIONS[section]) };
}

export async function addItem(req, res) {
  const { list, values } = getSection(req);
  list.push(values);
  await req.candidate.save();
  res.status(201).json(req.candidate);
}

export async function updateItem(req, res) {
  const { list, values } = getSection(req);
  const item = list.id(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found.');
  item.set(values);
  if (item.verified) item.verified = false; // An edited entry is no longer the verified one.
  await req.candidate.save();
  res.json(req.candidate);
}

export async function removeItem(req, res) {
  getSection(req).list.pull({ _id: req.params.id });
  await req.candidate.save();
  res.json(req.candidate);
}

export async function addSkill(req, res) {
  const { candidate } = req;
  const name = String(req.body.name ?? '').trim();
  const { type, level } = req.body;
  if (!name) throw new ApiError(400, 'Skill name is required.');

  const existing = candidate.skills.find((skill) => skill.name.toLowerCase() === name.toLowerCase());
  if (existing?.verified) {
    throw new ApiError(409, `${existing.name} is verified by an assessment. Retake the assessment to change its level.`);
  }
  if (existing) {
    existing.set({ type: type ?? existing.type, level: level ?? existing.level });
  } else {
    const known = await Skill.findOne({ name: equalsIgnoreCase(name) });
    candidate.skills.push({ name: known?.name ?? name, type: type ?? known?.type, level });
  }
  await candidate.save();
  res.json(candidate);
}

export async function removeSkill(req, res) {
  req.candidate.skills = req.candidate.skills.filter((skill) => skill.name !== req.params.name);
  await req.candidate.save();
  res.json(req.candidate);
}

// ---------- Resume ----------

// The first bytes of a file show what it really is, whatever its name says.
const FILE_TYPES = {
  pdf: { firstBytes: '25504446', contentType: 'application/pdf' },
  doc: { firstBytes: 'd0cf11e0', contentType: 'application/msword' },
  docx: { firstBytes: '504b0304', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
};
const extensionOf = (fileName) => fileName.split('.').pop().toLowerCase();

// Deletes the current file, unless an application was sent with it.
async function deleteUnusedResume(candidate) {
  const documentId = candidate.resume?.documentId;
  if (documentId && !(await Application.exists({ 'resume.documentId': documentId }))) {
    await Document.deleteOne({ _id: documentId });
  }
}

export async function uploadResume(req, res) {
  const { candidate, file } = req;
  if (!file) throw new ApiError(400, 'Choose a file to upload.');
  const fileType = FILE_TYPES[extensionOf(file.originalname)];
  if (!fileType || file.buffer.toString('hex', 0, 4) !== fileType.firstBytes) {
    throw new ApiError(400, 'Upload a valid PDF, DOC or DOCX file.');
  }

  const document = await Document.create({ candidateId: candidate._id, fileName: file.originalname, data: file.buffer });
  await deleteUnusedResume(candidate);
  candidate.resume = { documentId: document._id, fileName: file.originalname, fileSize: file.size, uploadedAt: new Date() };
  await candidate.save();
  res.json(candidate);
}

export async function removeResume(req, res) {
  await deleteUnusedResume(req.candidate);
  req.candidate.resume = null;
  await req.candidate.save();
  res.json(req.candidate);
}

// Recruiters can open any resume. Candidates can open only their own.
export async function downloadDocument(req, res) {
  const document = await Document.findById(req.params.id);
  const allowed = document && (req.organization || sameId(document.candidateId, req.candidate._id));
  if (!allowed) throw new ApiError(404, 'File not found.');
  res.attachment(document.fileName);
  res.type(FILE_TYPES[extensionOf(document.fileName)].contentType);
  res.send(document.data);
}

// ---------- Portfolio and candidate search ----------

async function getResults(candidateId) {
  const results = await AssessmentResult.find({ candidateId }).sort('takenAt').populate('assessment', 'title');
  return results.map((result) => {
    const { assessment, ...rest } = result.toJSON();
    return { ...rest, assessmentTitle: assessment?.title };
  });
}

export async function getPortfolio(req, res) {
  const candidate = await Candidate.findById(req.params.id);
  if (!candidate) throw new ApiError(404, 'Portfolio not found.');
  const isOwner = req.candidate && sameId(req.candidate._id, candidate._id);
  if (!candidate.portfolioPublic && !isOwner && !req.organization) {
    throw new ApiError(403, 'This portfolio is private.');
  }
  // Contact details and the resume are left out, because anyone with the link can see this.
  const { userId, email, phone, resume, ...portfolio } = candidate.toJSON();
  res.json({ ...portfolio, assessmentResults: await getResults(candidate._id) });
}

export async function searchCandidates(req, res) {
  const { q, category, skill, location, verifiedOnly, opportunityId } = req.query;

  let opportunity = null;
  if (opportunityId) {
    opportunity = await Opportunity.findById(String(opportunityId));
    if (!opportunity || !sameId(opportunity.organizationId, req.organization._id)) {
      throw new ApiError(403, 'You do not have access to this posting.');
    }
  }

  const conditions = [];
  if (category) conditions.push({ category: String(category) });
  if (verifiedOnly === 'true') conditions.push({ 'skills.verified': true });
  if (skill) conditions.push({ 'skills.name': equalsIgnoreCase(skill) });
  if (location) conditions.push({ location: contains(location) });
  if (q) {
    const text = contains(q);
    conditions.push({ $or: [{ fullName: text }, { headline: text }, { university: text }, { location: text }, { 'skills.name': text }] });
  }
  const candidates = await Candidate.find(conditions.length ? { $and: conditions } : {}).select(CANDIDATE_SUMMARY);

  const items = candidates.map((candidate) => ({
    ...candidate.toJSON(),
    matchScore: opportunity ? computeMatch(candidate.skills, opportunity.requiredSkills).score : null,
  }));
  if (opportunity) items.sort((a, b) => b.matchScore - a.matchScore);
  res.json(paginate(items, req.query));
}

export async function getCandidate(req, res) {
  const candidate = await Candidate.findById(req.params.id);
  if (!candidate) throw new ApiError(404, 'Candidate not found.');
  // Only applications sent to this recruiter's own postings.
  const opportunityIds = await Opportunity.find({ organizationId: req.organization._id }).distinct('_id');
  const applications = await Application.find({ candidateId: candidate._id, opportunityId: { $in: opportunityIds } })
    .sort('-appliedAt')
    .populate(forRecruiter);
  res.json({ ...candidate.toJSON(), applications, assessmentResults: await getResults(candidate._id) });
}
