import Application from '../models/Application.js';
import Opportunity from '../models/Opportunity.js';
import Organization from '../models/Organization.js';
import SavedOpportunity from '../models/SavedOpportunity.js';
import { ApiError } from '../utils/ApiError.js';
import { activeFilter, contains, equalsIgnoreCase, formatDate, notify, paginate, pick, postingState, sameId, startOfToday } from '../utils/helpers.js';
import { serializeOpportunities, serializeOpportunity, withOrganization } from '../utils/serializers.js';
import { computeMatch } from '../utils/skillMatch.js';

// What a recruiter may set. Fields such as "featured" and "viewCount" are not in this list.
const FIELDS = ['type', 'title', 'description', 'responsibilities', 'qualifications', 'eligibility', 'requiredSkills', 'location', 'workMode', 'employmentType', 'durationMonths', 'experienceLevel', 'compensation', 'openings', 'deadline'];

async function findOpportunity(id) {
  const opportunity = await Opportunity.findOne({ _id: id, deleted: false });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found.');
  return opportunity;
}

async function findOwnPosting(req) {
  const opportunity = await findOpportunity(req.params.id);
  if (!sameId(opportunity.organizationId, req.organization._id)) {
    throw new ApiError(403, 'This posting belongs to another organization.');
  }
  return opportunity;
}

function checkDeadline(deadline) {
  if (new Date(deadline) < startOfToday()) {
    const message = 'Deadline cannot be in the past.';
    throw new ApiError(400, message, { deadline: message });
  }
}

// ---------- Browsing ----------

const SORTERS = {
  recent: (a, b) => b.createdAt - a.createdAt,
  deadline: (a, b) => a.deadline - b.deadline,
  match: (a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0),
};

export async function listOpportunities(req, res) {
  const { q, type, workMode, experienceLevel, featured, organizationType, skill, sort } = req.query;

  const conditions = [{ ...activeFilter(), deleted: false }];
  if (type) conditions.push({ type: String(type) });
  if (workMode) conditions.push({ workMode: String(workMode) });
  if (experienceLevel) conditions.push({ experienceLevel: String(experienceLevel) });
  if (featured === 'true') conditions.push({ featured: true });
  if (skill) conditions.push({ 'requiredSkills.name': equalsIgnoreCase(skill) });
  if (organizationType) {
    const ids = await Organization.find({ type: String(organizationType) }).distinct('_id');
    conditions.push({ organizationId: { $in: ids } });
  }
  if (q) {
    const text = contains(q);
    const ids = await Organization.find({ name: text }).distinct('_id');
    conditions.push({ $or: [{ title: text }, { location: text }, { 'requiredSkills.name': text }, { organizationId: { $in: ids } }] });
  }

  const opportunities = await Opportunity.find({ $and: conditions }).sort('-createdAt').populate(withOrganization);
  const items = await serializeOpportunities(opportunities, req.candidate);
  items.sort(Object.hasOwn(SORTERS, sort ?? '') ? SORTERS[sort] : SORTERS.recent);
  res.json(paginate(items, req.query));
}

export async function getOpportunity(req, res) {
  const opportunity = await findOpportunity(req.params.id);
  opportunity.viewCount += 1;
  await Opportunity.updateOne({ _id: opportunity._id }, { $inc: { viewCount: 1 } }, { timestamps: false });

  const result = await serializeOpportunity(opportunity, req.candidate);
  if (req.candidate) result.match = computeMatch(req.candidate.skills, opportunity.requiredSkills);
  res.json(result);
}

// The six best matches that the candidate has not applied to yet.
export async function recommended(req, res) {
  const { candidate } = req;
  const appliedIds = await Application.find({ candidateId: candidate._id }).distinct('opportunityId');
  const filter = { ...activeFilter(), deleted: false, _id: { $nin: appliedIds } };
  if (['STUDENT', 'GRADUATE'].includes(candidate.category)) filter.experienceLevel = { $in: ['FRESHER', 'JUNIOR'] };

  const opportunities = await Opportunity.find(filter).sort('-createdAt').populate(withOrganization);
  const items = await serializeOpportunities(opportunities, candidate);
  res.json(items.sort(SORTERS.match).slice(0, 6));
}

// ---------- Saved opportunities (candidate) ----------

export async function savedList(req, res) {
  const ids = await SavedOpportunity.find({ candidateId: req.candidate._id }).distinct('opportunityId');
  const opportunities = await Opportunity.find({ _id: { $in: ids }, deleted: false }).populate(withOrganization);
  res.json(await serializeOpportunities(opportunities, req.candidate));
}

export async function save(req, res) {
  const opportunity = await findOpportunity(req.params.id);
  const entry = { candidateId: req.candidate._id, opportunityId: opportunity._id };
  await SavedOpportunity.updateOne(entry, entry, { upsert: true, setDefaultsOnInsert: true });
  res.json({ saved: true });
}

export async function unsave(req, res) {
  await SavedOpportunity.deleteOne({ candidateId: req.candidate._id, opportunityId: req.params.id });
  res.json({ saved: false });
}

// ---------- My postings (recruiter) ----------

export async function myPostings(req, res) {
  const opportunities = await Opportunity.find({ organizationId: req.organization._id, deleted: false })
    .sort('-createdAt')
    .populate(withOrganization);
  res.json(await serializeOpportunities(opportunities));
}

export async function createPosting(req, res) {
  checkDeadline(req.body.deadline);
  const opportunity = await Opportunity.create({ ...pick(req.body, FIELDS), organizationId: req.organization._id });
  res.status(201).json(await serializeOpportunity(opportunity));
}

export async function updatePosting(req, res) {
  const opportunity = await findOwnPosting(req);
  // An old deadline may stay as it is, but a new one cannot be in the past.
  const changed = new Date(req.body.deadline).toDateString() !== opportunity.deadline.toDateString();
  if (changed) checkDeadline(req.body.deadline);
  opportunity.set(pick(req.body, FIELDS));
  await opportunity.save();
  res.json(await serializeOpportunity(opportunity));
}

export async function setPostingStatus(req, res) {
  const opportunity = await findOwnPosting(req);
  opportunity.status = req.body.status;
  if (postingState(opportunity) === 'EXPIRED') {
    throw new ApiError(409, `The deadline (${formatDate(opportunity.deadline)}) has passed. Edit the posting to set a new deadline first.`);
  }
  await opportunity.save();
  res.json(await serializeOpportunity(opportunity));
}

export async function deletePosting(req, res) {
  const opportunity = await findOwnPosting(req);
  opportunity.deleted = true;
  await opportunity.save();
  await SavedOpportunity.deleteMany({ opportunityId: opportunity._id });

  const open = await Application.find({
    opportunityId: opportunity._id,
    status: { $nin: ['SELECTED', 'REJECTED', 'WITHDRAWN'] },
  }).populate('candidate', 'userId');
  for (const { candidate } of open) {
    if (candidate) await notify(candidate.userId, 'APPLICATION', 'Posting removed', `${opportunity.title} is no longer available.`, '/candidate/applications');
  }
  res.json({ success: true });
}
