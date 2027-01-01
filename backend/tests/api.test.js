const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const { createExpressApp } = require('../src/app');

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://localhost:27017/resume_analyzer_test';

const mockAiClient = {
  async health() {
    return { status: 'ok', bertModel: 'bert-base-uncased' };
  },
  async parseResumeText(text) {
    return {
      cleanedText: text,
      wordCount: text.split(/\s+/).length,
      sections: ['skills', 'projects'],
      skills: ['Angular', 'Node.js', 'MongoDB', 'BERT'],
      skillsDetailed: [
        { name: 'Angular', category: 'Frontend' },
        { name: 'Node.js', category: 'Backend' },
      ],
      categoryBreakdown: { Frontend: 1, Backend: 1 },
      experienceYears: 2,
      education: ['B.Tech CS'],
      email: 'test@example.com',
      phone: null,
    };
  },
  async analyzeMatch() {
    return {
      overallScore: 84,
      semanticScore: 82,
      bertScore: 80,
      sentenceTransformerScore: 84,
      tfidfScore: 76,
      skillScore: 88,
      matchedSkills: ['Angular', 'Node.js', 'MongoDB'],
      missingSkills: ['Docker'],
      missingRequiredSkills: [],
      missingPreferredSkills: ['Docker'],
      extraSkills: ['BERT'],
      recommendations: ["Bonus skill 'Docker': Containerize services."],
      shortlisted: true,
    };
  },
  async rankCandidates({ candidates }) {
    return {
      rankedCandidates: candidates.map((c) => ({
        candidateId: c.candidateId,
        resumeId: c.resumeId,
        overallScore: 84,
        semanticScore: 82,
        bertScore: 80,
        sentenceTransformerScore: 84,
        tfidfScore: 76,
        skillScore: 88,
        matchedSkills: ['Angular', 'Node.js'],
        missingSkills: ['Docker'],
        missingRequiredSkills: [],
        missingPreferredSkills: ['Docker'],
        extraSkills: ['BERT'],
        recommendations: ['Add Docker experience.'],
        shortlisted: true,
      })),
    };
  },
  async recommendJobs({ jobs }) {
    return {
      recommendations: jobs.map((j, i) => ({
        jobId: j.jobId,
        title: j.title,
        company: j.company,
        overallScore: 84,
        recommendationScore: 84,
        rank: i + 1,
        matchedSkills: ['Angular'],
        missingSkills: ['Docker'],
        recommendations: ['Add Docker'],
      })),
    };
  },
};

let server;
let baseUrl;

const mockGoogleVerifier = {
  getClientId() {
    return 'test-google-client-id.apps.googleusercontent.com';
  },
  async verifyIdToken(credential) {
    if (credential !== 'valid-google-token') {
      const err = new Error('Invalid token');
      err.status = 401;
      throw err;
    }
    return {
      googleId: 'google-sub-12345',
      email: 'google.student@portal.edu',
      name: 'Google Student',
      avatarUrl: 'https://example.com/avatar.png',
    };
  },
};

test.before(async () => {
  process.env.NODE_ENV = 'test';
  await connectDB(TEST_DB_URI);
  await mongoose.connection.dropDatabase();
  const app = createExpressApp({ aiClient: mockAiClient, googleVerifier: mockGoogleVerifier });
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Auth, RBAC, Resume Upload, Job Posting, AI Shortlist, and Analytics flow', async () => {
  // 1. Register recruiter & candidate
  const recReg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Recruiter One', email: 'rec@test.edu', password: 'Password1', role: 'recruiter', company: 'TestLab' },
  });
  assert.equal(recReg.status, 201);
  const recToken = recReg.data.token;

  const candReg = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Candidate One', email: 'cand@test.edu', password: 'Password1', role: 'candidate' },
  });
  assert.equal(candReg.status, 201);
  const candToken = candReg.data.token;

  // 2. RBAC check: candidate cannot create job
  const forbiddenJob = await api('/api/jobs', {
    method: 'POST',
    token: candToken,
    body: { title: 'Unauthorized Job', description: 'Should fail' },
  });
  assert.equal(forbiddenJob.status, 403);

  // 3. Recruiter creates job
  const jobRes = await api('/api/jobs', {
    method: 'POST',
    token: recToken,
    body: {
      title: 'MEAN Stack Developer',
      description: 'Angular, Node.js, MongoDB role',
      requiredSkills: ['Angular', 'Node.js', 'MongoDB'],
      preferredSkills: ['Docker'],
    },
  });
  assert.equal(jobRes.status, 201);
  const jobId = jobRes.data.job._id;

  // 4. Candidate uploads resume text
  const resumeRes = await api('/api/resumes/upload', {
    method: 'POST',
    token: candToken,
    body: { text: 'Skills: Angular, Node.js, MongoDB, BERT. Projects: Resume Matcher.' },
  });
  assert.equal(resumeRes.status, 201);
  assert.equal(resumeRes.data.matchesComputed, 1);

  // 5. Candidate gets recommendations & applies
  const recsRes = await api('/api/matches/recommendations', { token: candToken });
  assert.equal(recsRes.status, 200);
  assert.equal(recsRes.data.recommendations.length, 1);

  const applyRes = await api(`/api/jobs/${jobId}/apply`, { method: 'POST', token: candToken });
  assert.equal(applyRes.status, 201);
  assert.equal(applyRes.data.application.status, 'shortlisted');

  // 6. Recruiter fetches AI shortlist & analytics overview
  const shortlistRes = await api(`/api/matches/job/${jobId}/shortlist`, { token: recToken });
  assert.equal(shortlistRes.status, 200);
  assert.equal(shortlistRes.data.shortlist.length, 1);
  assert.equal(shortlistRes.data.shortlist[0].bertScore, 80);

  const analyticsRes = await api('/api/analytics/overview', { token: recToken });
  assert.equal(analyticsRes.status, 200);
  assert.equal(analyticsRes.data.kpis.totalJobs, 1);
  assert.equal(analyticsRes.data.kpis.shortlistedCount, 1);
});

test('Google Auth config and ID token login flow', async () => {
  const cfg = await api('/api/auth/config');
  assert.equal(cfg.status, 200);
  assert.equal(cfg.data.googleEnabled, true);
  assert.equal(cfg.data.googleClientId, 'test-google-client-id.apps.googleusercontent.com');

  const badGoogle = await api('/api/auth/google', {
    method: 'POST',
    body: { credential: 'bad-token', role: 'candidate' },
  });
  assert.equal(badGoogle.status, 401);

  const goodGoogle = await api('/api/auth/google', {
    method: 'POST',
    body: { credential: 'valid-google-token', role: 'candidate' },
  });
  assert.equal(goodGoogle.status, 200);
  assert.equal(goodGoogle.data.user.email, 'google.student@portal.edu');
  assert.equal(goodGoogle.data.user.authProvider, 'google');
  assert.ok(goodGoogle.data.token);
});

test('Explore companies and hackathons endpoints with candidate registration', async () => {
  const Company = require('../src/models/Company');
  const Hackathon = require('../src/models/Hackathon');

  await Company.create({
    name: 'TestLab',
    industry: 'AI Tech',
    location: 'Remote',
    description: 'AI testing lab',
    techStack: ['Angular', 'BERT'],
  });

  const hack = await Hackathon.create({
    title: 'Test AI Hack',
    organizer: 'TestLab',
    mode: 'Online',
    registrationDeadline: new Date('2027-05-01T00:00:00Z'),
    startDate: new Date('2027-05-10T00:00:00Z'),
    endDate: new Date('2027-05-12T00:00:00Z'),
    requiredSkills: ['Angular', 'BERT'],
    description: 'Build AI apps',
  });

  const candLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'cand@test.edu', password: 'Password1' },
  });
  const candToken = candLogin.data.token;

  const compRes = await api('/api/explore/companies', { token: candToken });
  assert.equal(compRes.status, 200);
  assert.equal(compRes.data.companies.length, 1);
  assert.equal(compRes.data.companies[0].openRolesCount, 1);

  const hackRes = await api('/api/explore/hackathons', { token: candToken });
  assert.equal(hackRes.status, 200);
  assert.equal(hackRes.data.hackathons.length, 1);
  assert.equal(hackRes.data.hackathons[0].skillFitScore, 100);

  const regRes = await api(`/api/explore/hackathons/${hack._id}/register`, {
    method: 'POST',
    token: candToken,
  });
  assert.equal(regRes.status, 200);
  assert.equal(regRes.data.isRegistered, true);
  assert.equal(regRes.data.registeredCount, 1);
});

test('User profile update and application withdrawal flow', async () => {
  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'cand@test.edu', password: 'Password1' },
  });
  const token = loginRes.data.token;

  const updateRes = await api('/api/auth/me', {
    method: 'PATCH',
    token,
    body: {
      headline: 'Senior MEAN & BERT Student',
      college: 'NIT Pune',
      degree: 'B.Tech CS',
      graduationYear: '2027',
      location: 'Pune, India',
      githubUrl: 'https://github.com/test-user',
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.user.college, 'NIT Pune');
  assert.equal(updateRes.data.user.headline, 'Senior MEAN & BERT Student');

  const appsRes = await api('/api/jobs/applications/me', { token });
  assert.equal(appsRes.status, 200);
  assert.equal(appsRes.data.applications.length, 1);
  assert.equal(appsRes.data.applications[0].matchSummary.overallScore, 84);

  const appId = appsRes.data.applications[0]._id;
  const withdrawRes = await api(`/api/jobs/applications/${appId}`, {
    method: 'DELETE',
    token,
  });
  assert.equal(withdrawRes.status, 200);
  assert.equal(withdrawRes.data.withdrawn, true);

  const appsAfter = await api('/api/jobs/applications/me', { token });
  assert.equal(appsAfter.data.applications.length, 0);
});
