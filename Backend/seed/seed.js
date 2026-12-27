// Fills the database with demo data:  npm run seed
// To erase everything and start again: npm run seed -- --reset
import 'dotenv/config';
import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

import Application from '../models/Application.js';
import Assessment from '../models/Assessment.js';
import AssessmentResult from '../models/AssessmentResult.js';
import Candidate from '../models/Candidate.js';
import CareerPath from '../models/CareerPath.js';
import Document from '../models/Document.js';
import Enrollment from '../models/Enrollment.js';
import Notification from '../models/Notification.js';
import Opportunity from '../models/Opportunity.js';
import Organization from '../models/Organization.js';
import Program from '../models/Program.js';
import SavedOpportunity from '../models/SavedOpportunity.js';
import Skill from '../models/Skill.js';
import Subscriber from '../models/Subscriber.js';
import User from '../models/User.js';

import { APPLICATIONS } from './data/applications.js';
import { ASSESSMENTS } from './data/assessments.js';
import { ASSESSMENT_RESULTS, CANDIDATES } from './data/candidates.js';
import { NOTIFICATIONS } from './data/notifications.js';
import { OPPORTUNITIES, SAVED_OPPORTUNITIES } from './data/opportunities.js';
import { ORGANIZATIONS } from './data/organizations.js';
import { ENROLLMENTS, PROGRAMS } from './data/programs.js';
import { CAREER_PATHS, SKILLS } from './data/skills.js';
import { USERS } from './data/users.js';

// The demo data uses readable IDs such as "cnd_aarav". This turns each one into a MongoDB ID.
// The same text always gives the same ID, so links between records keep working.
const toId = (text) => createHash('md5').update(text).digest('hex').slice(0, 24);

const REFERENCES = ['userId', 'organizationId', 'candidateId', 'opportunityId', 'programId', 'assessmentId'];

function convert({ id, ...record }) {
  if (id) record._id = toId(id);
  for (const field of REFERENCES) {
    if (record[field]) record[field] = toId(record[field]);
  }
  return record;
}

async function seed() {
  await connectDB();
  const models = [Application, Assessment, AssessmentResult, Candidate, CareerPath, Document, Enrollment, Notification, Opportunity, Organization, Program, SavedOpportunity, Skill, Subscriber, User];

  if (await User.exists({})) {
    if (!process.argv.includes('--reset')) {
      console.log('The database already has data, so nothing was changed.');
      console.log('To erase it and load the demo data again, run: npm run seed -- --reset');
      return;
    }
  }
  for (const model of models) await model.deleteMany({});

  const password = await bcrypt.hash('password123', 10);
  await User.insertMany(USERS.map((user) => ({ ...convert(user), password })));
  await Organization.insertMany(ORGANIZATIONS.map(convert));
  await Candidate.insertMany(CANDIDATES.map((candidate) => ({ portfolioPublic: true, ...convert(candidate) })));
  await Skill.insertMany(SKILLS);
  await CareerPath.insertMany(CAREER_PATHS.map(convert));
  await Assessment.insertMany(ASSESSMENTS.map(convert));
  await AssessmentResult.insertMany(ASSESSMENT_RESULTS.map(convert));
  await Opportunity.insertMany(OPPORTUNITIES.map(convert));
  await SavedOpportunity.insertMany(SAVED_OPPORTUNITIES.map(convert));
  await Application.insertMany(APPLICATIONS.map(convert));
  await Program.insertMany(PROGRAMS.map(convert));
  await Enrollment.insertMany(ENROLLMENTS.map(convert));
  await Notification.insertMany(NOTIFICATIONS.map((notification) => ({
    ...convert(notification),
    link: notification.link.replace(/opp_\w+/, toId), // Links that contain an opportunity ID
  })));

  console.log(`Demo data loaded: ${USERS.length} users, ${OPPORTUNITIES.length} opportunities, ${PROGRAMS.length} programs.`);
}

try {
  await seed();
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
