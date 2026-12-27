import Assessment from '../models/Assessment.js';
import AssessmentResult from '../models/AssessmentResult.js';
import CareerPath from '../models/CareerPath.js';
import Opportunity from '../models/Opportunity.js';
import Program from '../models/Program.js';
import Skill from '../models/Skill.js';
import { ApiError } from '../utils/ApiError.js';
import { activeFilter, notify } from '../utils/helpers.js';
import { serializeOpportunities, serializePrograms, withOrganization } from '../utils/serializers.js';
import { computeMatch } from '../utils/skillMatch.js';

export async function listSkills(req, res) {
  res.json(await Skill.find());
}

// Compares the candidate with every career path, and suggests programs and jobs for each.
export async function skillMapping(req, res) {
  const { candidate } = req;
  const [careerPaths, programDocs, opportunityDocs] = await Promise.all([
    CareerPath.find(),
    Program.find({ ...activeFilter(), audience: candidate.category }).populate(withOrganization),
    Opportunity.find({ ...activeFilter(), deleted: false }).populate(withOrganization),
  ]);
  const programs = await serializePrograms(programDocs, candidate);
  const opportunities = await serializeOpportunities(opportunityDocs, candidate);

  const paths = careerPaths.map((path) => {
    const { score, matched, partial, missing } = computeMatch(candidate.skills, path.requiredSkills);
    const gaps = [...missing, ...partial].map((skill) => skill.name.toLowerCase());
    const pathSkills = path.requiredSkills.map((skill) => skill.name.toLowerCase());
    const sharedSkills = (opportunity) =>
      opportunity.requiredSkills.filter((skill) => pathSkills.includes(skill.name.toLowerCase())).length;

    return {
      ...path.toJSON(),
      readiness: score,
      matched,
      partial,
      missing,
      recommendedPrograms: programs
        .filter((program) => program.skills.some((name) => gaps.includes(name.toLowerCase())))
        .slice(0, 3),
      matchingOpportunities: opportunities
        .filter((opportunity) => sharedSkills(opportunity) >= 2)
        .sort((a, b) => sharedSkills(b) - sharedSkills(a))
        .slice(0, 3),
    };
  });
  paths.sort((a, b) => b.readiness - a.readiness);
  res.json({ paths, skills: candidate.skills });
}

// ---------- Assessments ----------

function levelFromScore(score) {
  if (score >= 90) return 'EXPERT';
  if (score >= 70) return 'ADVANCED';
  if (score >= 50) return 'INTERMEDIATE';
  return 'BEGINNER';
}

async function findAssessment(id) {
  const assessment = await Assessment.findById(id);
  if (!assessment) throw new ApiError(404, 'Assessment not found.');
  return assessment;
}

export async function listAssessments(req, res) {
  const assessments = await Assessment.find();
  res.json(assessments.map((assessment) => {
    const { questions, ...summary } = assessment.toJSON();
    return { ...summary, questionCount: questions.length };
  }));
}

export async function getAssessment(req, res) {
  const { questions, ...summary } = (await findAssessment(req.params.id)).toJSON();
  res.json({
    ...summary,
    questionCount: questions.length,
    questions: questions.map(({ id, text, options }) => ({ id, text, options })), // Without the answers.
  });
}

export async function submitAssessment(req, res) {
  const { candidate, user } = req;
  const assessment = await findAssessment(req.params.id);
  const answers = req.body.answers ?? {};

  const review = assessment.questions.map((question) => ({
    questionId: question.id,
    selected: answers[question.id] ?? null,
    correctIndex: question.answer,
    correct: answers[question.id] === question.answer,
  }));
  const correctCount = review.filter((entry) => entry.correct).length;
  const score = Math.round((correctCount / review.length) * 100);
  const level = levelFromScore(score);
  const passed = score >= 50;

  const result = await AssessmentResult.create({
    assessmentId: assessment._id,
    candidateId: candidate._id,
    score,
    level,
    correctCount,
    totalQuestions: review.length,
  });

  if (passed) {
    // Add the verified skill to the profile, or update it.
    const name = assessment.skillName;
    const existing = candidate.skills.find((skill) => skill.name.toLowerCase() === name.toLowerCase());
    if (existing) existing.set({ level, verified: true });
    else candidate.skills.push({ name, type: assessment.kind, level, verified: true });
    await candidate.save();

    const label = level[0] + level.slice(1).toLowerCase(); // ADVANCED -> Advanced
    await notify(user._id, 'ASSESSMENT', 'Skill verified', `You earned a verified ${label} level in ${name}.`, '/candidate/assessments');
  }
  res.json({ ...result.toJSON(), assessmentTitle: assessment.title, skillName: assessment.skillName, passed, review });
}

export async function myResults(req, res) {
  const results = await AssessmentResult.find({ candidateId: req.candidate._id })
    .sort('-takenAt')
    .populate('assessment', 'title kind skillName');
  res.json(results.map((result) => {
    const { assessment, ...rest } = result.toJSON();
    return { ...rest, assessmentTitle: assessment?.title, kind: assessment?.kind, skillName: assessment?.skillName };
  }));
}
