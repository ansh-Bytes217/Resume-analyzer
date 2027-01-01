require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const MatchResult = require('../models/MatchResult');
const Application = require('../models/Application');
const Company = require('../models/Company');
const Hackathon = require('../models/Hackathon');
const { createAiClient } = require('../services/aiClient');
const { recomputeMatchesForJob } = require('../services/matchOrchestrator');

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB for seeding...');

  await Promise.all([
    User.deleteMany({}),
    Job.deleteMany({}),
    Resume.deleteMany({}),
    MatchResult.deleteMany({}),
    Application.deleteMany({}),
    Company.deleteMany({}),
    Hackathon.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Pass@123', 10);

  const recruiter = await User.create({
    name: 'Priya Sharma',
    email: 'recruiter@portal.edu',
    passwordHash,
    role: 'recruiter',
    company: 'Apex AI Talent Labs',
    headline: 'Technical Talent Lead',
    phone: '+91 98765 43210',
    location: 'Bengaluru, India',
    bio: 'Leading engineering & campus hiring for AI, NLP, and MEAN stack teams.',
  });

  const candidates = await User.insertMany([
    {
      name: 'Aarav Patel',
      email: 'candidate@portal.edu',
      passwordHash,
      role: 'candidate',
      headline: 'Full-Stack MEAN & AI Developer',
      phone: '+91 98201 11223',
      location: 'Pune, India',
      college: 'Institute of Engineering & Technology',
      degree: 'B.Tech Computer Science & Engineering',
      graduationYear: '2027',
      bio: 'Final-year CS student passionate about MEAN stack web platforms, HuggingFace BERT NLP pipelines, and building accessible user interfaces.',
      githubUrl: 'https://github.com/aarav-patel',
      linkedinUrl: 'https://linkedin.com/in/aarav-patel',
    },
    {
      name: 'Neha Verma',
      email: 'neha.verma@portal.edu',
      passwordHash,
      role: 'candidate',
      headline: 'NLP & Machine Learning Engineer',
    },
    {
      name: 'Rohan Kulkarni',
      email: 'rohan.k@portal.edu',
      passwordHash,
      role: 'candidate',
      headline: 'Frontend Angular & Data Visualization Developer',
    },
    {
      name: 'Simran Kaur',
      email: 'simran.k@portal.edu',
      passwordHash,
      role: 'candidate',
      headline: 'Cloud & Backend Node.js Engineer',
    },
  ]);

  const jobs = await Job.insertMany([
    {
      recruiterId: recruiter._id,
      title: 'MEAN Stack Full-Stack Developer',
      company: 'Apex AI Talent Labs',
      location: 'Bengaluru / Hybrid',
      jobType: 'Full-Time',
      description:
        'Build scalable web portals using MongoDB, Express.js, Angular, and Node.js. Implement JWT authentication, role-based access control, REST APIs, and Chart.js / D3.js analytics dashboards.',
      requiredSkills: ['Angular', 'Node.js', 'Express.js', 'MongoDB', 'TypeScript', 'JWT Authentication'],
      preferredSkills: ['Chart.js', 'D3.js', 'Docker'],
      minExperience: 1,
      status: 'open',
    },
    {
      recruiterId: recruiter._id,
      title: 'AI / NLP Engineer (BERT & Transformers)',
      company: 'Apex AI Talent Labs',
      location: 'Remote',
      jobType: 'Full-Time',
      description:
        'Design NLP pipelines using Python, Flask, BERT, Sentence Transformers, Scikit-learn, and Pandas to analyze resumes, compute semantic similarity, and build recommendation engines.',
      requiredSkills: ['Python', 'BERT', 'Sentence Transformers', 'Natural Language Processing', 'Flask', 'Scikit-learn', 'Pandas'],
      preferredSkills: ['PyTorch', 'Docker', 'MongoDB'],
      minExperience: 1,
      status: 'open',
    },
    {
      recruiterId: recruiter._id,
      title: 'Frontend Angular & Visualization Specialist',
      company: 'Apex AI Talent Labs',
      location: 'Pune / Remote',
      jobType: 'Internship',
      description:
        'Craft responsive Angular SPAs with TypeScript, RxJS, HTML5, CSS3, Chart.js, and D3.js interactive dashboards connected to REST APIs.',
      requiredSkills: ['Angular', 'TypeScript', 'RxJS', 'Chart.js', 'D3.js', 'HTML5', 'CSS3'],
      preferredSkills: ['Unit Testing', 'Git'],
      minExperience: 0,
      status: 'open',
    },
    {
      recruiterId: recruiter._id,
      title: 'Backend & Cloud Microservices Engineer',
      company: 'CloudScale Systems',
      location: 'Hyderabad',
      jobType: 'Full-Time',
      description:
        'Architect REST APIs in Node.js and Python Flask backed by MongoDB and Redis, containerized with Docker and deployed on AWS or Azure with CI/CD.',
      requiredSkills: ['Node.js', 'Express.js', 'MongoDB', 'REST API', 'Docker', 'AWS'],
      preferredSkills: ['Flask', 'Redis', 'CI/CD'],
      minExperience: 2,
      status: 'open',
    },
    {
      recruiterId: recruiter._id,
      title: 'Data Science & FinTech ML Intern',
      company: 'FinPulse Technologies',
      location: 'Mumbai / Hybrid',
      jobType: 'Internship',
      description:
        'Build fraud scoring pipelines using Python, Pandas, Scikit-learn, SQL, and REST APIs with interactive Chart.js monitoring dashboards.',
      requiredSkills: ['Python', 'Pandas', 'Scikit-learn', 'SQL', 'Machine Learning'],
      preferredSkills: ['Flask', 'Chart.js', 'Docker'],
      minExperience: 0,
      status: 'open',
    },
    {
      recruiterId: recruiter._id,
      title: 'Healthcare NLP Research Intern',
      company: 'HealthBridge AI',
      location: 'Remote',
      jobType: 'Internship',
      description:
        'Fine-tune BERT and Sentence-Transformer models in PyTorch for clinical document extraction and semantic search.',
      requiredSkills: ['Python', 'BERT', 'Sentence Transformers', 'PyTorch', 'Natural Language Processing'],
      preferredSkills: ['Pandas', 'Flask'],
      minExperience: 0,
      status: 'open',
    },
  ]);

  await Company.insertMany([
    {
      name: 'Apex AI Talent Labs',
      tagline: 'Building semantic recruitment & HR intelligence tools',
      industry: 'AI & HR Tech',
      location: 'Bengaluru, India',
      size: '150-300 employees',
      foundedYear: 2021,
      website: 'https://apexaitalent.example.com',
      description:
        'Apex AI Talent Labs develops next-generation MEAN stack and transformer-powered talent matching platforms for startups and university placement cells.',
      techStack: ['Angular', 'Node.js', 'Express.js', 'MongoDB', 'Python', 'BERT', 'Sentence Transformers'],
      cultureHighlights: ['Flexible Hybrid Work', 'Weekly AI Paper Club', 'PPO Opportunities for Interns'],
      hiringStatus: 'Actively Hiring',
      logoInitials: 'AA',
      brandColor: '#008bdc',
    },
    {
      name: 'FinPulse Technologies',
      tagline: 'Real-time payment analytics & fraud detection',
      industry: 'FinTech',
      location: 'Mumbai, India',
      size: '300-500 employees',
      foundedYear: 2019,
      website: 'https://finpulse.example.com',
      description:
        'FinPulse processes millions of daily UPI & card events with ML anomaly scoring, interactive risk dashboards, and low-latency Node.js services.',
      techStack: ['Python', 'Scikit-learn', 'Pandas', 'Node.js', 'PostgreSQL', 'Chart.js', 'Docker'],
      cultureHighlights: ['Mentorship Sprints', 'Hackathon Sponsor', 'High-Ownership Teams'],
      hiringStatus: 'Campus Partner',
      logoInitials: 'FP',
      brandColor: '#059669',
    },
    {
      name: 'CloudScale Systems',
      tagline: 'Cloud-native microservices & DevOps automation',
      industry: 'Cloud & Infrastructure',
      location: 'Hyderabad, India',
      size: '500+ employees',
      foundedYear: 2018,
      website: 'https://cloudscale.example.com',
      description:
        'CloudScale Systems builds resilient distributed backends, containerized API gateways, and multi-cloud observability platforms across AWS and Azure.',
      techStack: ['Node.js', 'Express.js', 'MongoDB', 'Redis', 'Docker', 'AWS', 'CI/CD'],
      cultureHighlights: ['Remote-First Fridays', 'Cloud Cert Reimbursement', 'Open Source Days'],
      hiringStatus: 'Actively Hiring',
      logoInitials: 'CS',
      brandColor: '#4f46e5',
    },
    {
      name: 'HealthBridge AI',
      tagline: 'Clinical NLP & patient triage intelligence',
      industry: 'HealthTech & AI',
      location: 'Bengaluru / Remote',
      size: '80-150 employees',
      foundedYear: 2022,
      website: 'https://healthbridge.example.com',
      description:
        'HealthBridge AI applies BERT, PyTorch, and structured medical ontologies to help hospitals summarize clinical notes and route diagnostics accurately.',
      techStack: ['Python', 'BERT', 'Sentence Transformers', 'PyTorch', 'Flask', 'Pandas'],
      cultureHighlights: ['Research-Driven Culture', 'Publication Support', 'Flexible Hours'],
      hiringStatus: 'Open Roles',
      logoInitials: 'HB',
      brandColor: '#dc2626',
    },
    {
      name: 'CodeCraft Studios',
      tagline: 'Design-first web apps & interactive data visualizations',
      industry: 'SaaS & Product',
      location: 'Pune, India',
      size: '50-120 employees',
      foundedYear: 2020,
      website: 'https://codecraft.example.com',
      description:
        'CodeCraft Studios partners with analytics startups to craft accessible Angular, React, D3.js, and Chart.js enterprise interfaces.',
      techStack: ['Angular', 'TypeScript', 'RxJS', 'D3.js', 'Chart.js', 'HTML5', 'CSS3'],
      cultureHighlights: ['Design Critiques', 'UI Engineering Guild', 'Paid Internships'],
      hiringStatus: 'Open Roles',
      logoInitials: 'CC',
      brandColor: '#d97706',
    },
  ]);

  await Hackathon.insertMany([
    {
      title: 'BuildWithBERT National AI Hackathon 2027',
      organizer: 'Apex AI Talent Labs',
      mode: 'Online',
      location: 'Pan-India (Online)',
      theme: 'NLP, Transformers & Career Tech',
      prizePool: '₹2,50,000 + Pre-Placement Interviews',
      registrationDeadline: new Date('2027-02-15T23:59:00Z'),
      startDate: new Date('2027-02-20T09:00:00Z'),
      endDate: new Date('2027-02-22T18:00:00Z'),
      teamSize: '1-4 members',
      eligibility: 'B.Tech / M.Tech / BCA / MCA Students',
      requiredSkills: ['Python', 'BERT', 'Sentence Transformers', 'Flask', 'Natural Language Processing'],
      description:
        'Build an intelligent NLP solution using HuggingFace BERT or Sentence Transformers for document understanding, semantic search, or career coaching.',
      status: 'Open',
      registeredCandidateIds: [candidates[1]._id],
    },
    {
      title: 'MEAN Stack Innovation Sprint',
      organizer: 'CodeCraft Studios & TalentShala',
      mode: 'Hybrid',
      location: 'Pune + Online',
      theme: 'Full-Stack Web & Interactive Dashboards',
      prizePool: '₹1,50,000 + Paid Summer Internships',
      registrationDeadline: new Date('2027-01-25T23:59:00Z'),
      startDate: new Date('2027-01-30T10:00:00Z'),
      endDate: new Date('2027-02-01T18:00:00Z'),
      teamSize: '2-4 members',
      eligibility: 'All Undergraduate & Postgraduate Engineering Students',
      requiredSkills: ['Angular', 'Node.js', 'Express.js', 'MongoDB', 'TypeScript', 'Chart.js'],
      description:
        'Design and deploy a responsive MEAN stack application featuring JWT RBAC security and real-time Chart.js or D3.js analytics.',
      status: 'Closing Soon',
      registeredCandidateIds: [candidates[0]._id],
    },
    {
      title: 'FinTech & Fraud Detection Challenge',
      organizer: 'FinPulse Technologies',
      mode: 'Online',
      location: 'Pan-India (Online)',
      theme: 'Machine Learning & Financial Risk',
      prizePool: '₹3,00,000 + Fast-Track Internships',
      registrationDeadline: new Date('2027-03-05T23:59:00Z'),
      startDate: new Date('2027-03-10T09:00:00Z'),
      endDate: new Date('2027-03-12T20:00:00Z'),
      teamSize: '1-3 members',
      eligibility: 'College Students & 2026/2027 Graduates',
      requiredSkills: ['Python', 'Pandas', 'Scikit-learn', 'Machine Learning', 'SQL'],
      description:
        'Tackle imbalanced real-time transaction streams using Scikit-learn, Pandas feature engineering, and explainable risk scoring.',
      status: 'Open',
      registeredCandidateIds: [],
    },
    {
      title: 'Campus Cloud & DevOps Hackfest',
      organizer: 'CloudScale Systems',
      mode: 'In-Person',
      location: 'Hyderabad Tech Park',
      theme: 'Containers, Microservices & AWS',
      prizePool: '₹1,75,000 + AWS Credits',
      registrationDeadline: new Date('2027-03-20T23:59:00Z'),
      startDate: new Date('2027-03-26T09:00:00Z'),
      endDate: new Date('2027-03-27T19:00:00Z'),
      teamSize: '2-4 members',
      eligibility: 'Engineering Students across India',
      requiredSkills: ['Docker', 'Node.js', 'REST API', 'AWS', 'CI/CD'],
      description:
        'Architect zero-downtime containerized microservices with automated CI/CD pipelines and observability dashboards.',
      status: 'Upcoming',
      registeredCandidateIds: [],
    },
    {
      title: 'HealthAI Clinical NLP Datathon',
      organizer: 'HealthBridge AI',
      mode: 'Online',
      location: 'Remote',
      theme: 'Healthcare NLP & Deep Learning',
      prizePool: '₹2,00,000 + Research Fellowships',
      registrationDeadline: new Date('2027-02-28T23:59:00Z'),
      startDate: new Date('2027-03-04T09:00:00Z'),
      endDate: new Date('2027-03-06T18:00:00Z'),
      teamSize: '1-4 members',
      eligibility: 'B.Tech / M.Tech / PhD Students',
      requiredSkills: ['Python', 'BERT', 'PyTorch', 'Pandas', 'Natural Language Processing'],
      description:
        'Extract structured medical entities and rank clinical trial matches using PyTorch and transformer models.',
      status: 'Open',
      registeredCandidateIds: [],
    },
  ]);

  const resumeSamples = [
    {
      candidate: candidates[0],
      fileName: 'aarav_patel_resume.pdf',
      rawText:
        'Aarav Patel\naarav.patel@example.com\nSummary\nFull-Stack MEAN & AI Developer with 2+ years of experience building web applications and NLP tools.\nSkills\nAngular, TypeScript, JavaScript, Node.js, Express.js, MongoDB, Python, Flask, BERT, Chart.js, JWT Authentication, Git, Docker\nExperience\nSoftware Engineer 2024 - Present\nBuilt MEAN stack career portal reducing screening time by 45%.\nEducation\nB.Tech in Computer Science\nProjects\nIntelligent Resume Analyzer with Angular, Express.js, MongoDB, and Flask BERT API.',
      skills: ['Angular', 'TypeScript', 'JavaScript', 'Node.js', 'Express.js', 'MongoDB', 'Python', 'Flask', 'BERT', 'Chart.js', 'JWT Authentication', 'Git', 'Docker'],
      experienceYears: 2,
      education: ['B.Tech in Computer Science'],
    },
    {
      candidate: candidates[1],
      fileName: 'neha_verma_nlp_resume.pdf',
      rawText:
        'Neha Verma\nneha.verma@example.com\nSummary\nAI/ML Engineer with 3+ years of experience specializing in Natural Language Processing, BERT, Sentence Transformers, PyTorch, Scikit-learn, Pandas, and Flask APIs.\nExperience\nML Engineer 2023 - Present\nDeployed BERT semantic similarity scoring improving match precision by 32%.\nEducation\nM.Tech in Data Science\nProjects\nSemantic Job Matching Engine with BERT, Sentence Transformers, Pandas, MongoDB, and Docker.',
      skills: ['Python', 'BERT', 'Sentence Transformers', 'Natural Language Processing', 'PyTorch', 'Scikit-learn', 'Pandas', 'Flask', 'MongoDB', 'Docker'],
      experienceYears: 3,
      education: ['M.Tech in Data Science'],
    },
    {
      candidate: candidates[2],
      fileName: 'rohan_kulkarni_frontend.pdf',
      rawText:
        'Rohan Kulkarni\nrohan.k@example.com\nSummary\nFrontend Angular Developer with 1+ years of experience crafting interactive dashboards using Angular, TypeScript, RxJS, HTML5, CSS3, Chart.js, D3.js, and Git.\nEducation\nB.E. in Information Technology\nProjects\nRecruiter Analytics Dashboard with D3.js and Chart.js.',
      skills: ['Angular', 'TypeScript', 'RxJS', 'HTML5', 'CSS3', 'Chart.js', 'D3.js', 'Git'],
      experienceYears: 1,
      education: ['B.E. in Information Technology'],
    },
    {
      candidate: candidates[3],
      fileName: 'simran_kaur_cloud.pdf',
      rawText:
        'Simran Kaur\nsimran.k@example.com\nSummary\nBackend & Cloud Engineer with 3+ years of experience designing REST APIs with Node.js, Express.js, MongoDB, Redis, Docker, AWS, and CI/CD pipelines.\nExperience\nBackend Developer 2022 - Present\nScaled microservices to handle 10k req/min with 99.9% uptime.\nEducation\nB.Tech in Electronics and Communication\nProjects\nContainerized Microservice Gateway on AWS.',
      skills: ['Node.js', 'Express.js', 'MongoDB', 'REST API', 'Redis', 'Docker', 'AWS', 'CI/CD', 'Git'],
      experienceYears: 3,
      education: ['B.Tech in Electronics and Communication'],
    },
  ];

  const resumes = [];
  for (const sample of resumeSamples) {
    const r = await Resume.create({
      candidateId: sample.candidate._id,
      fileName: sample.fileName,
      rawText: sample.rawText,
      parsedData: {
        skills: sample.skills,
        skillsDetailed: sample.skills.map((name) => ({ name, category: 'Technical' })),
        experienceYears: sample.experienceYears,
        education: sample.education,
        sections: ['summary', 'skills', 'experience', 'education', 'projects'],
        wordCount: sample.rawText.split(/\s+/).length,
      },
    });
    resumes.push(r);
  }

  // Create initial applications
  await Application.create({
    jobId: jobs[0]._id,
    candidateId: candidates[0]._id,
    resumeId: resumes[0]._id,
    status: 'shortlisted',
  });
  await Application.create({
    jobId: jobs[1]._id,
    candidateId: candidates[1]._id,
    resumeId: resumes[1]._id,
    status: 'shortlisted',
  });

  // Compute AI scores using Flask service if online, otherwise create deterministic fallback scores
  const aiClient = createAiClient();
  let aiOnline = false;
  try {
    await aiClient.health();
    aiOnline = true;
  } catch (_err) {
    aiOnline = false;
  }

  if (aiOnline) {
    console.log('AI service detected online — computing live BERT + Sentence-Transformer scores...');
    for (const job of jobs) {
      await recomputeMatchesForJob(aiClient, job);
    }
  } else {
    console.log('AI service offline — seeding baseline skill-based match scores (use Recompute AI once Flask is up).');
    for (const job of jobs) {
      const reqSet = new Set(job.requiredSkills.map((s) => s.toLowerCase()));
      for (const resume of resumes) {
        const candSkills = resume.parsedData.skills || [];
        const matched = candSkills.filter((s) => reqSet.has(s.toLowerCase()));
        const missing = job.requiredSkills.filter(
          (req) => !candSkills.some((cs) => cs.toLowerCase() === req.toLowerCase())
        );
        const skillScore = job.requiredSkills.length
          ? Math.round((matched.length / job.requiredSkills.length) * 100)
          : 75;
        const semanticScore = Math.min(95, Math.round(skillScore * 0.85 + 12));
        const overallScore = Math.round(0.45 * skillScore + 0.4 * semanticScore + 0.15 * skillScore);
        await MatchResult.create({
          jobId: job._id,
          candidateId: resume.candidateId,
          resumeId: resume._id,
          overallScore,
          semanticScore,
          bertScore: Math.max(40, semanticScore - 3),
          sentenceTransformerScore: Math.min(98, semanticScore + 2),
          tfidfScore: skillScore,
          skillScore,
          matchedSkills: matched,
          missingSkills: missing,
          missingRequiredSkills: missing,
          missingPreferredSkills: [],
          extraSkills: candSkills.filter((s) => !reqSet.has(s.toLowerCase())),
          recommendations: missing.length
            ? missing.slice(0, 3).map((s) => `Missing required skill '${s}': Add hands-on projects demonstrating ${s}.`)
            : ['Strong alignment! Highlight quantifiable project outcomes.'],
          shortlisted: overallScore >= 65,
        });
      }
    }
  }

  console.log('Seed complete!');
  console.log('Demo Recruiter -> recruiter@portal.edu / Pass@123');
  console.log('Demo Candidate -> candidate@portal.edu / Pass@123');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
