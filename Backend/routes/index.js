// Every address of the API in one place.
//   allow('CANDIDATE') / allow('RECRUITER')  only that account type
//   allow()                                  any signed-in user
//   (nothing)                                public
// Fixed paths such as /opportunities/mine must come before /opportunities/:id.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { allow } from '../middleware/auth.js';
import { uploadResume } from '../middleware/upload.js';
import * as auth from '../controllers/authController.js';
import * as candidates from '../controllers/candidateController.js';
import * as opportunities from '../controllers/opportunityController.js';
import * as applications from '../controllers/applicationController.js';
import * as skills from '../controllers/skillController.js';
import * as programs from '../controllers/programController.js';
import * as organizations from '../controllers/organizationController.js';
import * as notifications from '../controllers/notificationController.js';
import * as publicPages from '../controllers/publicController.js';

const router = Router();
const candidate = allow('CANDIDATE');
const recruiter = allow('RECRUITER');
const signedIn = allow();

// Slows down password guessing: 30 failed attempts every 15 minutes.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  message: { message: 'Too many attempts. Please try again in 15 minutes.' },
});

// Account
router.post('/auth/register', limiter, auth.register);
router.post('/auth/login', limiter, auth.login);
router.post('/auth/forgot-password', limiter, auth.forgotPassword);
router.post('/auth/reset-password', limiter, auth.resetPassword);
router.get('/auth/me', signedIn, auth.me);
router.delete('/auth/me', signedIn, auth.deleteAccount);
router.patch('/auth/me/preferences', signedIn, auth.updatePreferences);
router.post('/auth/change-password', signedIn, auth.changePassword);

// Candidate profile
router.get('/candidates/me', candidate, candidates.getProfile);
router.patch('/candidates/me', candidate, candidates.updateProfile);
router.post('/candidates/me/skills', candidate, candidates.addSkill);
router.delete('/candidates/me/skills/:name', candidate, candidates.removeSkill);
router.post('/candidates/me/resume', candidate, uploadResume, candidates.uploadResume);
router.delete('/candidates/me/resume', candidate, candidates.removeResume);
router.post('/candidates/me/:section', candidate, candidates.addItem);
router.put('/candidates/me/:section/:id', candidate, candidates.updateItem);
router.delete('/candidates/me/:section/:id', candidate, candidates.removeItem);
router.get('/candidates', recruiter, candidates.searchCandidates);
router.get('/candidates/:id', recruiter, candidates.getCandidate);
router.get('/portfolios/:id', candidates.getPortfolio);
router.get('/documents/:id/download', signedIn, candidates.downloadDocument);

// Jobs and internships
router.get('/opportunities', opportunities.listOpportunities);
router.get('/opportunities/recommended', candidate, opportunities.recommended);
router.get('/opportunities/saved', candidate, opportunities.savedList);
router.get('/opportunities/mine', recruiter, opportunities.myPostings);
router.get('/opportunities/:id', opportunities.getOpportunity);
router.post('/opportunities', recruiter, opportunities.createPosting);
router.put('/opportunities/:id', recruiter, opportunities.updatePosting);
router.patch('/opportunities/:id/status', recruiter, opportunities.setPostingStatus);
router.delete('/opportunities/:id', recruiter, opportunities.deletePosting);
router.put('/opportunities/:id/save', candidate, opportunities.save);
router.delete('/opportunities/:id/save', candidate, opportunities.unsave);

// Applications
router.post('/applications', candidate, applications.apply);
router.get('/applications/mine', candidate, applications.myApplications);
router.post('/applications/:id/withdraw', candidate, applications.withdraw);
router.get('/applications/received', recruiter, applications.receivedApplications);
router.patch('/applications/:id/status', recruiter, applications.updateStatus);
router.put('/applications/:id/interview', recruiter, applications.scheduleInterview);
router.patch('/applications/:id/internship', recruiter, applications.updateInternship);

// Skills and assessments
router.get('/skills', skills.listSkills);
router.get('/skill-mapping', candidate, skills.skillMapping);
router.get('/assessments', candidate, skills.listAssessments);
router.get('/assessments/results/mine', candidate, skills.myResults);
router.get('/assessments/:id', candidate, skills.getAssessment);
router.post('/assessments/:id/submit', candidate, skills.submitAssessment);

// Learning and collaboration programs
router.get('/programs', programs.listPrograms);
router.get('/programs/mine', recruiter, programs.myPrograms);
router.post('/programs', recruiter, programs.createProgram);
router.put('/programs/:id', recruiter, programs.updateProgram);
router.delete('/programs/:id', recruiter, programs.deleteProgram);
router.get('/programs/:id/enrollees', recruiter, programs.enrollees);
router.get('/enrollments/mine', candidate, programs.myEnrollments);
router.post('/programs/:id/enroll', candidate, programs.enroll);
router.delete('/programs/:id/enroll', candidate, programs.unenroll);

// Organization and reports
router.get('/organizations/me', recruiter, organizations.getOrganization);
router.patch('/organizations/me', recruiter, organizations.updateOrganization);
router.post('/organizations/me/verification', recruiter, organizations.requestVerification);
router.get('/recruiters/me/analytics', recruiter, organizations.analytics);
router.get('/institutions/me/insights', recruiter, organizations.institutionInsights);

// Notifications
router.get('/notifications', signedIn, notifications.listNotifications);
router.post('/notifications/read-all', signedIn, notifications.markAllRead);
router.patch('/notifications/:id/read', signedIn, notifications.markRead);
router.delete('/notifications/:id', signedIn, notifications.deleteNotification);

// Landing page
router.get('/stats/public', publicPages.publicStats);
router.get('/organizations', publicPages.listOrganizations);
router.post('/newsletter', publicPages.subscribe);

export default router;
