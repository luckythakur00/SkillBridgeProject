import { SKILL_LEVELS } from '../config/constants.js';

const rank = (level) => SKILL_LEVELS.indexOf(level) + 1; // BEGINNER = 1 ... EXPERT = 4

// Compares a candidate's skills with the required skills and returns a score out of 100.
// This is the same formula as src/utils/skillMatch.js in the frontend.
export function computeMatch(candidateSkills, requiredSkills) {
  const matched = [];
  const partial = [];
  const missing = [];
  let points = 0;

  for (const { name, level, type } of requiredSkills) {
    const have = candidateSkills.find((skill) => skill.name.toLowerCase() === name.toLowerCase());
    if (!have) {
      missing.push({ name, level, type });
      continue;
    }
    const entry = { name, level, type, currentLevel: have.level, verified: Boolean(have.verified) };
    if (rank(have.level) >= rank(level)) {
      points += 1;
      matched.push(entry);
    } else {
      points += rank(have.level) / rank(level);
      partial.push(entry);
    }
  }

  const score = requiredSkills.length ? Math.round((points / requiredSkills.length) * 100) : 0;
  return { score, matched, partial, missing };
}
