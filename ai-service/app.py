"""Flask API server for Resume Parsing, BERT/Sentence-Transformer Matching, and Recommendations."""

from __future__ import annotations

import os
from functools import lru_cache

from flask import Flask, jsonify, request
from flask_cors import CORS

from nlp.matcher import SemanticMatcher
from nlp.parser import extract_text_from_bytes, parse_resume_text
from nlp.skill_analyzer import SkillAnalyzer


@lru_cache(maxsize=1)
def get_skill_analyzer() -> SkillAnalyzer:
    return SkillAnalyzer()


@lru_cache(maxsize=1)
def get_matcher() -> SemanticMatcher:
    return SemanticMatcher(skill_analyzer=get_skill_analyzer(), load_models=True)


def create_app(matcher: SemanticMatcher | None = None) -> Flask:
    app = Flask(__name__)
    CORS(app)

    def resolve_matcher() -> SemanticMatcher:
        return matcher if matcher is not None else get_matcher()

    @app.get("/health")
    def health():
        return jsonify(
            {
                "status": "ok",
                "service": "resume-ai-service",
                "bertModel": os.getenv("BERT_MODEL", "bert-base-uncased"),
                "sentenceTransformerModel": os.getenv("ST_MODEL", "all-MiniLM-L6-v2"),
                "scoringMode": os.getenv("SCORING_MODE", "hybrid"),
            }
        )

    @app.post("/parse-resume")
    def parse_resume():
        try:
            if "file" in request.files:
                uploaded = request.files["file"]
                raw_text = extract_text_from_bytes(uploaded.read(), uploaded.filename or "resume.txt")
            else:
                payload = request.get_json(silent=True) or {}
                raw_text = payload.get("text", "")

            if not raw_text or not raw_text.strip():
                return jsonify({"error": "No resume file or text content provided."}), 400

            parsed = parse_resume_text(raw_text)
            analyzer = get_skill_analyzer()
            skills = analyzer.extract_skills(parsed["cleanedText"])
            skill_names = [s["name"] for s in skills]

            return jsonify(
                {
                    **parsed,
                    "skills": skill_names,
                    "skillsDetailed": skills,
                    "categoryBreakdown": analyzer.category_breakdown(skill_names),
                }
            )
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        except Exception as exc:
            return jsonify({"error": f"Failed to parse resume: {exc}"}), 500

    @app.post("/analyze-match")
    def analyze_match():
        payload = request.get_json(silent=True) or {}
        resume_text = payload.get("resumeText", "")
        job_description = payload.get("jobDescription", "")
        if not resume_text.strip() or not job_description.strip():
            return jsonify({"error": "Both 'resumeText' and 'jobDescription' are required."}), 400

        result = resolve_matcher().score_match(
            resume_text=resume_text,
            job_description=job_description,
            required_skills=payload.get("requiredSkills"),
            preferred_skills=payload.get("preferredSkills"),
            min_experience=float(payload.get("minExperience", 0) or 0),
        )
        return jsonify(result)

    @app.post("/rank-candidates")
    def rank_candidates():
        payload = request.get_json(silent=True) or {}
        job_description = payload.get("jobDescription", "")
        candidates = payload.get("candidates", [])
        if not job_description.strip():
            return jsonify({"error": "'jobDescription' is required."}), 400
        if not isinstance(candidates, list):
            return jsonify({"error": "'candidates' must be a list."}), 400

        ranked = resolve_matcher().rank_candidates(
            job_description=job_description,
            candidates=candidates,
            required_skills=payload.get("requiredSkills"),
            preferred_skills=payload.get("preferredSkills"),
            min_experience=float(payload.get("minExperience", 0) or 0),
        )
        return jsonify({"rankedCandidates": ranked, "totalCandidates": len(ranked)})

    @app.post("/recommend-jobs")
    def recommend_jobs():
        payload = request.get_json(silent=True) or {}
        resume_text = payload.get("resumeText", "")
        jobs = payload.get("jobs", [])
        if not resume_text.strip():
            return jsonify({"error": "'resumeText' is required."}), 400
        if not isinstance(jobs, list):
            return jsonify({"error": "'jobs' must be a list."}), 400

        recommendations = resolve_matcher().recommend_jobs(
            resume_text=resume_text,
            jobs=jobs,
            applied_job_ids=payload.get("appliedJobIds"),
            past_applied_texts=payload.get("pastAppliedTexts"),
        )
        return jsonify({"recommendations": recommendations, "totalJobs": len(recommendations)})

    return app


if __name__ == "__main__":
    app = create_app()
    port = int(os.getenv("PORT", "5001"))
    # Pre-warm BERT and Sentence-Transformer models on startup
    get_matcher()
    app.run(host="0.0.0.0", port=port, debug=False)
