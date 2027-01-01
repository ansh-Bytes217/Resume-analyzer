# Intelligent Resume Analyzer & Job Match Portal

A full-stack **MEAN + Python AI/ML** platform that parses candidate resumes, extracts skills, computes semantic similarity using **HuggingFace BERT (`bert-base-uncased`)** and **Sentence Transformers (`all-MiniLM-L6-v2`)**, provides **skill-gap analysis & personalized job recommendations** for candidates, and generates **AI-ranked shortlists & real-time analytics dashboards** (Chart.js + D3.js) for recruiters.

---

## System Architecture

```text
Candidate Resume (PDF / DOCX / TXT)
   ↓
Angular 19 Frontend (Candidate & Recruiter Portals + Chart.js / D3.js)
   ↓  (REST + JWT + RBAC)
Node.js / Express.js Backend (Upload, Auth, Orchestration, Analytics)
   ├──► MongoDB (Users, Resumes, Jobs, MatchResults, Applications)
   └──► Python Flask AI Service
          ├── pypdf / python-docx (Text & Section Parsing)
          ├── HuggingFace BERT (bert-base-uncased contextual embeddings)
          ├── Sentence Transformers (all-MiniLM-L6-v2 semantic similarity)
          ├── Scikit-learn (TF-IDF + Cosine Similarity)
          └── Pandas (Skill Taxonomy Extraction, Gap Analysis & Ranking)
```

---

## Tech Stack

| Component | Technology |
| :--- | :--- |
| **Frontend** | Angular 19, TypeScript, RxJS, SCSS |
| **Visualization** | Chart.js (`chart.js`), D3.js (`d3`) |
| **Backend** | Node.js, Express.js, Mongoose, Multer |
| **Database** | MongoDB |
| **AI / ML** | Python Flask API, HuggingFace BERT (`bert-base-uncased`), Sentence Transformers (`all-MiniLM-L6-v2`), Scikit-learn, Pandas, PyTorch |
| **Security** | JWT Authentication (`jsonwebtoken`), `bcryptjs`, Role-Based Access Control (`candidate` / `recruiter`), Helmet |
| **Deployment** | Docker & `docker-compose.yml` (ready for AWS / Azure) |

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js** v20+ (`v22` verified)
- **Python** 3.11 or 3.12 (`ai-service/.venv` already configured)
- **MongoDB** running locally on `mongodb://localhost:27017`

### 1. Start the Python Flask AI Service (Port 5001)
```powershell
cd ai-service
.\.venv\Scripts\python.exe app.py
```
> **Note:** On the very first startup, HuggingFace downloads `bert-base-uncased` and `all-MiniLM-L6-v2` into your local cache.

### 2. Seed Sample Data & Start the Express Backend (Port 5000)
```powershell
cd backend
# Optional: seed realistic demo jobs, candidate resumes, and match scores
node src/seed/seedData.js
node src/server.js
```

### 3. Start the Angular Frontend (Port 4200)
```powershell
cd frontend
npx ng serve
```
Open **http://localhost:4200** in your browser.

### Demo Accounts (from `seedData.js`)
- **Recruiter:** `recruiter@portal.edu` / `Pass@123`
- **Candidate:** `candidate@portal.edu` / `Pass@123`

### Optional: Enable Google Sign-In
1. Create an **OAuth 2.0 Client ID** (Web application) in Google Cloud Console.
2. Add `http://localhost:4200` under **Authorized JavaScript origins**.
3. Set `GOOGLE_CLIENT_ID=<your-client-id>` in `backend/.env` and restart the Express backend.

---

## Docker Deployment (Full Stack)

```bash
docker compose up --build
```
- Frontend: `http://localhost:4200`
- Backend API: `http://localhost:5000/api/health`
- Flask AI Service: `http://localhost:5001/health`

---

## Running Automated Tests

- **Flask AI Service (`pytest`):**
  ```powershell
  cd ai-service
  .\.venv\Scripts\python.exe -m pytest -v
  ```
- **Express Backend (`node --test`):**
  ```powershell
  cd backend
  node --test tests/*.test.js
  ```
- **Angular Production Build:**
  ```powershell
  cd frontend
  npm run build
  ```
