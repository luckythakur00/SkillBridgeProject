// Turns database documents into the exact shape the frontend needs.
import Application from '../models/Application.js';
import Enrollment from '../models/Enrollment.js';
import SavedOpportunity from '../models/SavedOpportunity.js';
import { computeMatch } from './skillMatch.js';
import { postingState, sameId } from './helpers.js';

export const ORGANIZATION_SUMMARY = 'name type industry location logoUrl logoColor verificationStatus';
export const CANDIDATE_SUMMARY = 'userId fullName headline category location university degree graduationYear cgpa skills resume';
export const withOrganization = { path: 'organization', select: ORGANIZATION_SUMMARY };

// Opportunities need .populate(withOrganization) first. The candidate is optional.
export async function serializeOpportunities(opportunities, candidate = null) {
  const applications = await Application.find({ opportunityId: { $in: opportunities.map((o) => o._id) } })
    .select('opportunityId candidateId status');
  const saved = candidate ? await SavedOpportunity.find({ candidateId: candidate._id }) : [];

  return opportunities.map((opportunity) => {
    const received = applications.filter((a) => sameId(a.opportunityId, opportunity._id));
    const result = {
      ...opportunity.toJSON(),
      state: postingState(opportunity),
      applicantCount: received.length,
    };
    if (candidate) {
      const own = received.find((a) => sameId(a.candidateId, candidate._id));
      result.matchScore = computeMatch(candidate.skills, opportunity.requiredSkills).score;
      result.isSaved = saved.some((s) => sameId(s.opportunityId, opportunity._id));
      result.applicationStatus = own?.status ?? null;
    }
    return result;
  });
}

export async function serializeOpportunity(opportunity, candidate = null) {
  await opportunity.populate(withOrganization);
  const [result] = await serializeOpportunities([opportunity], candidate);
  return result;
}

// Programs need .populate(withOrganization) first. The candidate is optional.
export async function serializePrograms(programs, candidate = null) {
  const enrollments = await Enrollment.find({ programId: { $in: programs.map((p) => p._id) } });

  return programs.map((program) => {
    const enrolled = enrollments.filter((e) => sameId(e.programId, program._id));
    return {
      ...program.toJSON(),
      state: postingState(program),
      enrolledCount: enrolled.length,
      seatsLeft: Math.max(program.seats - enrolled.length, 0),
      isEnrolled: candidate ? enrolled.some((e) => sameId(e.candidateId, candidate._id)) : false,
    };
  });
}

export async function serializeProgram(program, candidate = null) {
  await program.populate(withOrganization);
  const [result] = await serializePrograms([program], candidate);
  return result;
}

const withOpportunity = {
  path: 'opportunity',
  select: 'title type location deleted requiredSkills organizationId',
  populate: withOrganization,
};
const withCandidate = { path: 'candidate', select: CANDIDATE_SUMMARY };
export const forRecruiter = [withOpportunity, withCandidate];
export const forCandidate = [withOpportunity];

// Applications need .populate(forCandidate) first. The recruiter's private note is removed.
export function hideRecruiterNote(application) {
  const { recruiterNote, ...visible } = application.toJSON();
  return visible;
}
