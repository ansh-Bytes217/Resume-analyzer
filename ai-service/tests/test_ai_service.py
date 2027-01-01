"""Unit and API tests for the Flask BERT + Sentence-Transformer AI service."""

from __future__ import annotations

import hashlib

import numpy as np
import pytest

from app import create_app
from nlp.matcher import SemanticMatcher
from nlp.parser import parse_resume_text
from nlp.skill_analyzer import SkillAnalyzer


class DeterministicTestMatcher(SemanticMatcher):
    """Lightweight deterministic matcher subclass for fast unit tests without downloading weights."""

    def __init__(self) -> None:
        super().__init__(load_models=False)

    def _ensure_models_loaded(self) -> None:
        return None

    @staticmethod
    def _hash_vec(text: str, dim: int = 64) -> np.ndarray:
        vec = np.zeros(dim, dtype=np.float32)
        for token in text.lower().split():
            idx = int(hashlib.md5(token.encode("utf-8")).hexdigest(), 16) % dim
            vec[idx] += 1.0
        norm = np.linalg.norm(vec)
        return vec / norm if norm > 0 else vec

    def encode_bert(self, text: str) -> np.ndarray:
        return self._hash_vec(text, dim=64)

    def encode_sentence_transformer(self, text: str) -> np.ndarray:
        return self._hash_vec(text, dim=64)


def test_parse_resume_text_extracts_sections_and_experience():
    sample = """
    Jane Doe
    jane.doe@example.com
    Summary
    Full-stack developer with 3+ years of experience.
    Skills
    Angular, TypeScript, Node.js, Express.js, MongoDB, Python, BERT
    Experience
    Software Engineer 2022 - Present
    Improved API throughput by 40%.
    Education
    B.Tech in Computer Science, 2022
    Projects
    Resume Analyzer using Flask and Sentence Transformers.
    """
    parsed = parse_resume_text(sample)
    assert parsed["email"] == "jane.doe@example.com"
    assert parsed["experienceYears"] >= 3.0
    assert "skills" in parsed["sections"]
    assert "projects" in parsed["sections"]
    assert any("B.Tech" in edu for edu in parsed["education"])


def test_skill_analyzer_detects_aliases_and_gaps():
    analyzer = SkillAnalyzer()
    resume = "Built APIs with nodejs, expressjs, mongo, sklearn, and bert-base-uncased."
    gap = analyzer.analyze_skill_gap(
        resume_text=resume,
        job_description="Looking for Node.js, MongoDB, Angular, and Docker engineer.",
        required_skills=["Node.js", "MongoDB", "Angular"],
        preferred_skills=["Docker"],
    )
    assert "Node.js" in gap["matchedSkills"]
    assert "MongoDB" in gap["matchedSkills"]
    assert "Angular" in gap["missingRequiredSkills"]
    assert "Docker" in gap["missingPreferredSkills"]
    assert 0 <= gap["skillScore"] <= 100
    assert any("Angular" in tip for tip in gap["recommendations"])


def test_flask_endpoints_rank_and_recommend():
    app = create_app(matcher=DeterministicTestMatcher())
    client = app.test_client()

    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    assert health_resp.get_json()["bertModel"] == "bert-base-uncased"

    parse_resp = client.post(
        "/parse-resume",
        json={"text": "Skills: Python, Flask, BERT, Pandas, Scikit-learn, MongoDB"},
    )
    assert parse_resp.status_code == 200
    assert "BERT" in parse_resp.get_json()["skills"]

    rank_resp = client.post(
        "/rank-candidates",
        json={
            "jobDescription": "Python ML Engineer with BERT, Flask, Scikit-learn, Pandas",
            "requiredSkills": ["Python", "BERT", "Flask", "Scikit-learn", "Pandas"],
            "candidates": [
                {
                    "candidateId": "c1",
                    "resumeId": "r1",
                    "candidateName": "Strong Match",
                    "resumeText": "Python ML Engineer skilled in BERT, Flask, Scikit-learn, Pandas, PyTorch.",
                },
                {
                    "candidateId": "c2",
                    "resumeId": "r2",
                    "candidateName": "Partial Match",
                    "resumeText": "Frontend developer skilled in HTML5, CSS3, Angular.",
                },
            ],
        },
    )
    assert rank_resp.status_code == 200
    ranked = rank_resp.get_json()["rankedCandidates"]
    assert ranked[0]["candidateId"] == "c1"
    assert ranked[0]["overallScore"] > ranked[1]["overallScore"]

    rec_resp = client.post(
        "/recommend-jobs",
        json={
            "resumeText": "MEAN Stack developer with Angular, Node.js, Express.js, MongoDB, JWT",
            "jobs": [
                {
                    "jobId": "j1",
                    "title": "MEAN Stack Developer",
                    "company": "Acme",
                    "description": "Angular, Node.js, Express.js, MongoDB web portal.",
                    "requiredSkills": ["Angular", "Node.js", "Express.js", "MongoDB"],
                },
                {
                    "jobId": "j2",
                    "title": "C++ Embedded Engineer",
                    "company": "Beta",
                    "description": "Low-level C++ firmware.",
                    "requiredSkills": ["C++"],
                },
            ],
        },
    )
    assert rec_resp.status_code == 200
    recs = rec_resp.get_json()["recommendations"]
    assert recs[0]["jobId"] == "j1"
