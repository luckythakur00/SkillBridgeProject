import Application from '../models/Application.js';
import Candidate from '../models/Candidate.js';
import Opportunity from '../models/Opportunity.js';
import { APPLICATION_TRANSITIONS, STATUS_LABELS } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { formatDate, notify, notifyRecruiter, postingState, sameId } from '../utils/helpers.js';
import { forCandidate, forRecruiter, hideRecruiterNote } from '../utils/serializers.js';
import { computeMatch } from '../utils/skillMatch.js';

// Moves an application to a new status, if that move is allowed.
function moveStatus(application, status, note = null) {
  if (!APPLICATION_TRANSITIONS[application.status].includes(status)) {
    throw new ApiError(409, `An application in "${STATUS_LABELS[application.status]}" cannot move to "${STATUS_LABELS[status] ?? status}".`);
  }
  application.status = status;
  application.timeline.push({ status, at: new Date(), note: note || null });
}

// ---------- Candidate ----------

export async function apply(req, res) {
  const { candidate } = req;
  const opportunity = await Opportunity.findOne({ _id: String(req.body.opportunityId), deleted: false });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found.');
  if (postingState(opportunity) !== 'ACTIVE') {
    throw new ApiError(409, 'This opportunity is no longer accepting applications.');
  }
  const ids = { candidateId: candidate._id, opportunityId: opportunity._id };
  if (await Application.exists(ids)) throw new ApiError(409, 'You have already applied for this opportunity.');

  const application = await Application.create({
    ...ids,
    coverNote: req.body.coverNote,
    resume: candidate.resume,
    matchScore: computeMatch(candidate.skills, opportunity.requiredSkills).score,
    timeline: [{ status: 'APPLIED', at: new Date() }],
  });
  await notifyRecruiter(opportunity.organizationId, 'APPLICATION', 'New application received',
    `${candidate.fullName} applied for ${opportunity.title}.`, `/recruiter/applications?opportunity=${opportunity.id}`);

  await application.populate(forCandidate);
  res.status(201).json(hideRecruiterNote(application));
}

export async function myApplications(req, res) {
  const applications = await Application.find({ candidateId: req.candidate._id }).sort('-appliedAt').populate(forCandidate);
  res.json(applications.map(hideRecruiterNote));
}

export async function withdraw(req, res) {
  const { candidate } = req;
  const application = await Application.findOne({ _id: req.params.id, candidateId: candidate._id }).populate(forCandidate);
  if (!application) throw new ApiError(404, 'Application not found.');
  moveStatus(application, 'WITHDRAWN');
  await application.save();

  const { opportunity } = application;
  await notifyRecruiter(opportunity.organizationId, 'APPLICATION', 'Application withdrawn',
    `${candidate.fullName} withdrew from ${opportunity.title}.`, '/recruiter/applications');
  res.json(hideRecruiterNote(application));
}

// ---------- Recruiter ----------

export async function receivedApplications(req, res) {
  const ownIds = await Opportunity.find({ organizationId: req.organization._id }).distinct('_id');
  const { opportunityId } = req.query;
  const wanted = opportunityId ? ownIds.filter((id) => sameId(id, opportunityId)) : ownIds;
  res.json(await Application.find({ opportunityId: { $in: wanted } }).sort('-appliedAt').populate(forRecruiter));
}

// Finds an application sent to one of this recruiter's own postings.
async function findReceived(req) {
  const application = await Application.findById(req.params.id).populate(forRecruiter);
  if (!application) throw new ApiError(404, 'Application not found.');
  if (!sameId(application.opportunity.organizationId, req.organization._id)) {
    throw new ApiError(403, 'You do not have access to this application.');
  }
  return application;
}

const notifyCandidate = (application, type, title, message) =>
  notify(application.candidate.userId, type, title, message, '/candidate/applications');

export async function updateStatus(req, res) {
  const { status, note } = req.body;
  if (status === 'WITHDRAWN') throw new ApiError(403, 'Only the candidate can withdraw an application.');
  if (status === 'INTERVIEW') throw new ApiError(400, 'Schedule the interview to move to this stage.');

  const application = await findReceived(req);
  moveStatus(application, status, note);
  await application.save();
  await notifyCandidate(application, 'APPLICATION', `Application update: ${STATUS_LABELS[status]}`,
    `${req.organization.name}, ${application.opportunity.title}.`);
  res.json(application);
}

export async function scheduleInterview(req, res) {
  const application = await findReceived(req);
  if (application.status !== 'INTERVIEW') moveStatus(application, 'INTERVIEW', 'Interview scheduled');
  const { scheduledAt, mode, details } = req.body;
  application.interview = { scheduledAt, mode, details };
  await application.save();
  await notifyCandidate(application, 'INTERVIEW', 'Interview scheduled',
    `${application.opportunity.title}: ${formatDate(scheduledAt, { dateStyle: 'medium', timeStyle: 'short' })}.`);
  res.json(application);
}

// Records progress and mentor feedback for a selected intern.
export async function updateInternship(req, res) {
  const { progress, note, mentorName, complete } = req.body;
  const application = await findReceived(req);
  const { opportunity } = application;
  if (opportunity.type !== 'INTERNSHIP' || application.status !== 'SELECTED') {
    throw new ApiError(409, 'Progress can only be recorded for a selected intern.');
  }
  if (application.internshipRecord?.completedAt) throw new ApiError(409, 'This internship is already completed.');

  const now = new Date();
  if (!application.internshipRecord) application.internshipRecord = { startedAt: now };
  const record = application.internshipRecord;
  record.progress = complete ? 100 : Math.min(Math.max(Number(progress) || 0, 0), 100);
  record.updates.push({ note, mentorName, progress: record.progress, at: now });
  if (complete) record.completedAt = now;
  await application.save();

  if (complete) {
    // The completed internship becomes a verified entry in the candidate's portfolio.
    const experience = {
      title: opportunity.title,
      company: req.organization.name,
      period: `Completed ${formatDate(now, { month: 'short', year: 'numeric' })}`,
      type: 'Internship',
      description: note,
      verified: true,
    };
    await Candidate.updateOne({ _id: application.candidateId }, { $push: { experience } });
  }
  await notifyCandidate(application, 'APPLICATION', complete ? 'Internship completed' : 'New internship feedback',
    `${req.organization.name}, ${opportunity.title}.`);
  res.json(application);
}
