import Application from '../models/Application.js';
import Candidate from '../models/Candidate.js';
import CareerPath from '../models/CareerPath.js';
import Opportunity from '../models/Opportunity.js';
import { APPLICATION_STATUSES, INSTITUTION_TYPES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { activeFilter, equalsIgnoreCase, pick, postingState, sameId } from '../utils/helpers.js';
import { forRecruiter } from '../utils/serializers.js';
import { computeMatch } from '../utils/skillMatch.js';

const FIELDS = ['name', 'type', 'industry', 'location', 'description', 'website', 'contactEmail', 'contactPhone', 'size', 'foundedYear', 'logoUrl'];

export function getOrganization(req, res) {
  res.json(req.organization);
}

export async function updateOrganization(req, res) {
  req.organization.set(pick(req.body, FIELDS));
  await req.organization.save();
  res.json(req.organization);
}

export async function requestVerification(req, res) {
  if (req.organization.verificationStatus === 'UNVERIFIED') {
    req.organization.verificationStatus = 'PENDING';
    await req.organization.save();
  }
  res.json(req.organization);
}

// Counts how often each skill appears. Returns the 8 most common: [{ skill, count }]
function topSkills(names) {
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

const countStatus = (applications, ...statuses) => applications.filter((a) => statuses.includes(a.status)).length;

// ---------- Recruiter analytics ----------

const WEEK = 7 * 24 * 60 * 60 * 1000;

export async function analytics(req, res) {
  const postings = await Opportunity.find({ organizationId: req.organization._id, deleted: false });
  const applications = await Application.find({ opportunityId: { $in: postings.map((p) => p._id) } })
    .sort('-appliedAt')
    .populate(forRecruiter);
  const active = postings.filter((p) => postingState(p) === 'ACTIVE');

  // Applications received in each of the last 8 weeks.
  const trend = Array.from({ length: 8 }, (_, index) => {
    const end = Date.now() - (7 - index) * WEEK;
    const inWeek = applications.filter((a) => a.appliedAt > end - WEEK && a.appliedAt <= end);
    return { weekEnding: new Date(end), applications: inWeek.length };
  });

  const performance = postings.map((posting) => {
    const received = applications.filter((a) => sameId(a.opportunityId, posting._id));
    return {
      id: posting.id,
      title: posting.title,
      type: posting.type,
      state: postingState(posting),
      views: posting.viewCount,
      applications: received.length,
      shortlisted: countStatus(received, 'SHORTLISTED', 'INTERVIEW', 'SELECTED'),
      selected: countStatus(received, 'SELECTED'),
    };
  });
  performance.sort((a, b) => b.applications - a.applications);

  res.json({
    totals: {
      activeJobs: active.filter((p) => p.type === 'JOB').length,
      activeInternships: active.filter((p) => p.type === 'INTERNSHIP').length,
      expiredPostings: postings.filter((p) => postingState(p) === 'EXPIRED').length,
      applications: applications.length,
      shortlisted: countStatus(applications, 'SHORTLISTED', 'INTERVIEW'),
      selected: countStatus(applications, 'SELECTED'),
      views: postings.reduce((sum, p) => sum + p.viewCount, 0),
    },
    statusDistribution: APPLICATION_STATUSES.map((status) => ({ status, count: countStatus(applications, status) })),
    skillDistribution: topSkills(applications.flatMap((a) => a.candidate?.skills.map((s) => s.name) ?? [])),
    trend,
    performance,
    recent: applications.slice(0, 5),
  });
}

// ---------- Institution insights (colleges and universities) ----------

function placementStatus(applications) {
  if (countStatus(applications, 'SELECTED')) return 'PLACED';
  if (countStatus(applications, 'SHORTLISTED', 'INTERVIEW')) return 'IN_PROCESS';
  if (countStatus(applications, 'APPLIED', 'UNDER_REVIEW')) return 'APPLYING';
  return 'NOT_STARTED';
}

export async function institutionInsights(req, res) {
  if (!INSTITUTION_TYPES.includes(req.organization.type)) {
    throw new ApiError(403, 'Institution insights are available to colleges, universities and educational institutions.');
  }

  // Students are linked to their college by its name.
  const name = equalsIgnoreCase(req.organization.name);
  const candidates = await Candidate.find({
    category: { $ne: 'ACADEMICIAN' },
    $or: [{ university: name }, { 'education.institution': name }],
  });
  const [applications, careerPaths, activePostings] = await Promise.all([
    Application.find({ candidateId: { $in: candidates.map((c) => c._id) } }).populate('opportunity', 'type requiredSkills'),
    CareerPath.find(),
    Opportunity.find({ ...activeFilter(), deleted: false }),
  ]);

  const missingSkills = []; // Skills that rejected students did not have.
  const students = candidates.map((student) => {
    const own = applications.filter((a) => sameId(a.candidateId, student._id));
    for (const { status, opportunity } of own) {
      if (status === 'REJECTED') missingSkills.push(...computeMatch(student.skills, opportunity.requiredSkills).missing.map((s) => s.name));
    }
    return {
      id: student.id,
      fullName: student.fullName,
      degree: student.degree,
      graduationYear: student.graduationYear,
      skillCount: student.skills.length,
      verifiedSkills: student.skills.filter((skill) => skill.verified).length,
      // How close the student is to their best matching career path.
      readiness: Math.max(0, ...careerPaths.map((path) => computeMatch(student.skills, path.requiredSkills).score)),
      applications: own.length,
      internships: own.filter((a) => a.status === 'SELECTED' && a.opportunity.type === 'INTERNSHIP').length,
      placementStatus: placementStatus(own),
    };
  });
  students.sort((a, b) => b.readiness - a.readiness);

  const totalReadiness = students.reduce((sum, student) => sum + student.readiness, 0);
  res.json({
    totals: {
      students: students.length,
      averageReadiness: students.length ? Math.round(totalReadiness / students.length) : 0,
      withVerifiedSkills: students.filter((s) => s.verifiedSkills > 0).length,
      inInternships: students.filter((s) => s.internships > 0).length,
      placed: students.filter((s) => s.placementStatus === 'PLACED').length,
      inProcess: students.filter((s) => s.placementStatus === 'IN_PROCESS').length,
    },
    students,
    skillDemand: topSkills(activePostings.flatMap((posting) => posting.requiredSkills.map((s) => s.name))),
    rejectionGaps: topSkills(missingSkills),
  });
}
