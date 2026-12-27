import Assessment from '../models/Assessment.js';
import Candidate from '../models/Candidate.js';
import Opportunity from '../models/Opportunity.js';
import Organization from '../models/Organization.js';
import Program from '../models/Program.js';
import Subscriber from '../models/Subscriber.js';
import { activeFilter } from '../utils/helpers.js';
import { ORGANIZATION_SUMMARY } from '../utils/serializers.js';

// Numbers for the landing page.
export async function publicStats(req, res) {
  const [opportunities, organizations, candidates, programs, assessments] = await Promise.all([
    Opportunity.countDocuments({ ...activeFilter(), deleted: false }),
    Organization.countDocuments(),
    Candidate.countDocuments(),
    Program.countDocuments(activeFilter()),
    Assessment.countDocuments(),
  ]);
  res.json({ opportunities, organizations, candidates, programs, assessments });
}

export async function listOrganizations(req, res) {
  res.json(await Organization.find().select(ORGANIZATION_SUMMARY));
}

export async function subscribe(req, res) {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  if (!(await Subscriber.exists({ email }))) await Subscriber.create({ email });
  res.json({ success: true });
}
