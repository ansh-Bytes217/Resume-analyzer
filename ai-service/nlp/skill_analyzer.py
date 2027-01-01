"""Pandas-backed skill extraction, keyword analysis, and skill-gap recommendation engine."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pandas as pd


class SkillAnalyzer:
    """Extracts normalized skills using a curated Pandas skill taxonomy and builds skill-gap feedback."""

    def __init__(self, skills_db_path: str | Path | None = None) -> None:
        default_path = Path(__file__).resolve().parent.parent / "data" / "skills_db.json"
        path = Path(skills_db_path) if skills_db_path else default_path
        with path.open("r", encoding="utf-8") as fh:
            records = json.load(fh)

        self.skills_df = pd.DataFrame(records)
        self._patterns: list[tuple[str, str, str, re.Pattern[str]]] = []
        for _, row in self.skills_df.iterrows():
            terms = [row["name"], *row.get("aliases", [])]
            escaped = [re.escape(t.strip()) for t in terms if t and t.strip()]
            # Use non-alphanumeric boundary checks so symbols like C++, Node.js, Chart.js match accurately
            joined = "|".join(escaped)
            pattern = re.compile(rf"(?<![A-Za-z0-9]){joined}(?![A-Za-z0-9])", re.IGNORECASE)
            self._patterns.append((row["name"], row["category"], row["tip"], pattern))

    def extract_skills(self, text: str) -> list[dict[str, str]]:
        """Return unique canonical skills found in the input text."""
        if not text:
            return []
        found: list[dict[str, str]] = []
        seen: set[str] = set()
        for name, category, _tip, pattern in self._patterns:
            if name not in seen and pattern.search(text):
                seen.add(name)
                found.append({"name": name, "category": category})
        return found

    def extract_skill_names(self, text: str) -> list[str]:
        """Return canonical skill names found in the input text."""
        return [item["name"] for item in self.extract_skills(text)]

    def normalize_skill_list(self, skills: list[str]) -> list[str]:
        """Map user-provided skill strings to canonical names when known, preserving custom ones."""
        if not skills:
            return []
        alias_lookup: dict[str, str] = {}
        for _, row in self.skills_df.iterrows():
            alias_lookup[row["name"].lower()] = row["name"]
            for alias in row.get("aliases", []):
                alias_lookup[alias.lower()] = row["name"]

        normalized: list[str] = []
        seen: set[str] = set()
        for raw in skills:
            cleaned = raw.strip()
            if not cleaned:
                continue
            canonical = alias_lookup.get(cleaned.lower(), cleaned)
            if canonical.lower() not in seen:
                seen.add(canonical.lower())
                normalized.append(canonical)
        return normalized

    def category_breakdown(self, skill_names: list[str]) -> dict[str, int]:
        """Count extracted skills per category using Pandas groupby."""
        if not skill_names:
            return {}
        matched_df = self.skills_df[self.skills_df["name"].isin(skill_names)]
        if matched_df.empty:
            return {}
        counts = matched_df.groupby("category")["name"].count().to_dict()
        return {str(k): int(v) for k, v in counts.items()}

    def analyze_skill_gap(
        self,
        resume_text: str,
        job_description: str,
        required_skills: list[str] | None = None,
        preferred_skills: list[str] | None = None,
        parsed_sections: list[str] | None = None,
    ) -> dict[str, Any]:
        """Compute matched, missing, and extra skills plus personalized improvement tips."""
        candidate_skills = self.extract_skill_names(resume_text)
        candidate_set = {s.lower(): s for s in candidate_skills}

        req = self.normalize_skill_list(required_skills or [])
        if not req:
            req = self.extract_skill_names(job_description)
        pref = [s for s in self.normalize_skill_list(preferred_skills or []) if s.lower() not in {r.lower() for r in req}]

        matched_required = [s for s in req if s.lower() in candidate_set]
        missing_required = [s for s in req if s.lower() not in candidate_set]
        matched_preferred = [s for s in pref if s.lower() in candidate_set]
        missing_preferred = [s for s in pref if s.lower() not in candidate_set]

        job_all_lower = {s.lower() for s in [*req, *pref]}
        extra_skills = [s for s in candidate_skills if s.lower() not in job_all_lower]

        req_ratio = (len(matched_required) / len(req)) if req else 1.0
        pref_ratio = (len(matched_preferred) / len(pref)) if pref else req_ratio
        if req and pref:
            skill_score = round((0.75 * req_ratio + 0.25 * pref_ratio) * 100, 2)
        else:
            skill_score = round(req_ratio * 100, 2)

        recommendations = self._build_recommendations(
            missing_required=missing_required,
            missing_preferred=missing_preferred,
            resume_text=resume_text,
            parsed_sections=parsed_sections or [],
        )

        return {
            "candidateSkills": candidate_skills,
            "requiredSkills": req,
            "preferredSkills": pref,
            "matchedSkills": [*matched_required, *matched_preferred],
            "missingSkills": [*missing_required, *missing_preferred],
            "missingRequiredSkills": missing_required,
            "missingPreferredSkills": missing_preferred,
            "extraSkills": extra_skills,
            "skillScore": skill_score,
            "categoryBreakdown": self.category_breakdown(candidate_skills),
            "recommendations": recommendations,
        }

    def _build_recommendations(
        self,
        missing_required: list[str],
        missing_preferred: list[str],
        resume_text: str,
        parsed_sections: list[str],
    ) -> list[str]:
        """Generate actionable skill-gap and resume-quality suggestions."""
        tips_map = dict(zip(self.skills_df["name"].str.lower(), self.skills_df["tip"]))
        suggestions: list[str] = []

        for skill in missing_required[:4]:
            tip = tips_map.get(skill.lower(), f"Build and document hands-on experience with {skill}.")
            suggestions.append(f"Missing required skill '{skill}': {tip}")

        for skill in missing_preferred[:2]:
            tip = tips_map.get(skill.lower(), f"Adding {skill} will strengthen your competitiveness.")
            suggestions.append(f"Bonus skill '{skill}': {tip}")

        if not re.search(r"\b\d+%|\b\d+x\b|\b\d+\+\b", resume_text):
            suggestions.append(
                "Quantify impact in your bullet points (e.g., latency reduced by 35%, accuracy improved to 92%)."
            )

        if "projects" not in parsed_sections:
            suggestions.append("Add a dedicated 'Projects' section highlighting architecture, tech stack, and outcomes.")

        if len(resume_text.split()) < 120:
            suggestions.append("Expand your resume with concise technical descriptions of your projects and coursework.")

        if not suggestions:
            suggestions.append("Strong alignment! Tailor your top summary bullet points to mirror key job responsibilities.")

        return suggestions
