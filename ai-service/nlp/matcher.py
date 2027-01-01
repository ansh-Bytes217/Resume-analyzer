"""BERT + Sentence-Transformer + Scikit-learn semantic similarity and ranking engine."""

from __future__ import annotations

import os
from typing import Any

import numpy as np
import pandas as pd
import torch
from sentence_transformers import SentenceTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from transformers import AutoModel, AutoTokenizer

from nlp.parser import parse_resume_text
from nlp.skill_analyzer import SkillAnalyzer


def _clamp_score(value: float) -> float:
    return round(float(max(0.0, min(100.0, value))), 2)


class SemanticMatcher:
    """Computes resume-to-job similarity using HuggingFace BERT, Sentence Transformers, and TF-IDF."""

    def __init__(
        self,
        bert_model_name: str | None = None,
        st_model_name: str | None = None,
        scoring_mode: str | None = None,
        shortlist_threshold: float | None = None,
        skill_analyzer: SkillAnalyzer | None = None,
        load_models: bool = True,
    ) -> None:
        self.bert_model_name = bert_model_name or os.getenv("BERT_MODEL", "bert-base-uncased")
        self.st_model_name = st_model_name or os.getenv("ST_MODEL", "all-MiniLM-L6-v2")
        self.scoring_mode = (scoring_mode or os.getenv("SCORING_MODE", "hybrid")).lower()
        self.shortlist_threshold = float(shortlist_threshold or os.getenv("SHORTLIST_THRESHOLD", "65"))
        self.skill_analyzer = skill_analyzer or SkillAnalyzer()

        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.bert_tokenizer = None
        self.bert_model = None
        self.st_model = None
        if load_models:
            self._ensure_models_loaded()

    def _ensure_models_loaded(self) -> None:
        if self.bert_model is None or self.bert_tokenizer is None:
            self.bert_tokenizer = AutoTokenizer.from_pretrained(self.bert_model_name)
            self.bert_model = AutoModel.from_pretrained(self.bert_model_name).to(self.device)
            self.bert_model.eval()
        if self.st_model is None:
            self.st_model = SentenceTransformer(self.st_model_name, device=self.device)

    def encode_bert(self, text: str) -> np.ndarray:
        """Compute L2-normalized mean-pooled BERT contextual embedding across 512-token chunks."""
        self._ensure_models_loaded()
        tokens = self.bert_tokenizer(
            text or " ",
            return_tensors="pt",
            truncation=False,
            add_special_tokens=False,
        )["input_ids"][0]

        max_body_tokens = 510
        stride = 384
        if len(tokens) == 0:
            chunks = [torch.tensor([self.bert_tokenizer.cls_token_id, self.bert_tokenizer.sep_token_id])]
        else:
            chunks = []
            start = 0
            while start < len(tokens):
                window = tokens[start : start + max_body_tokens]
                chunk = torch.cat(
                    [
                        torch.tensor([self.bert_tokenizer.cls_token_id]),
                        window,
                        torch.tensor([self.bert_tokenizer.sep_token_id]),
                    ]
                )
                chunks.append(chunk)
                if start + max_body_tokens >= len(tokens):
                    break
                start += stride

        chunk_embeddings: list[np.ndarray] = []
        with torch.no_grad():
            for chunk in chunks[:6]:
                input_ids = chunk.unsqueeze(0).to(self.device)
                attention_mask = torch.ones_like(input_ids, device=self.device)
                outputs = self.bert_model(input_ids=input_ids, attention_mask=attention_mask)
                token_embeddings = outputs.last_hidden_state
                mask_expanded = attention_mask.unsqueeze(-1).expand(token_embeddings.size()).float()
                pooled = (token_embeddings * mask_expanded).sum(dim=1) / mask_expanded.sum(dim=1).clamp(min=1e-9)
                vec = pooled.squeeze(0).cpu().numpy()
                chunk_embeddings.append(vec)

        mean_vec = np.mean(chunk_embeddings, axis=0)
        norm = np.linalg.norm(mean_vec)
        return mean_vec / norm if norm > 0 else mean_vec

    def encode_sentence_transformer(self, text: str) -> np.ndarray:
        """Compute L2-normalized Sentence-Transformer bi-encoder embedding."""
        self._ensure_models_loaded()
        vec = self.st_model.encode(text or " ", normalize_embeddings=True)
        return np.asarray(vec, dtype=np.float32)

    @staticmethod
    def _tfidf_similarity(text_a: str, text_b: str) -> float:
        if not text_a.strip() or not text_b.strip():
            return 0.0
        vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        try:
            matrix = vectorizer.fit_transform([text_a, text_b])
            sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
            return _clamp_score(sim * 100.0)
        except ValueError:
            return 0.0

    def score_match(
        self,
        resume_text: str,
        job_description: str,
        required_skills: list[str] | None = None,
        preferred_skills: list[str] | None = None,
        min_experience: float = 0.0,
    ) -> dict[str, Any]:
        """Score a single resume against a job description with full explainability."""
        parsed = parse_resume_text(resume_text)
        skill_gap = self.skill_analyzer.analyze_skill_gap(
            resume_text=resume_text,
            job_description=job_description,
            required_skills=required_skills,
            preferred_skills=preferred_skills,
            parsed_sections=parsed["sections"],
        )

        # Calibrate cosine similarities to intuitive 0-100 scales
        bert_resume = self.encode_bert(resume_text)
        bert_job = self.encode_bert(job_description)
        bert_cosine = float(cosine_similarity([bert_resume], [bert_job])[0][0])
        bert_score = _clamp_score(((bert_cosine - 0.45) / 0.48) * 100.0)

        st_resume = self.encode_sentence_transformer(resume_text)
        st_job = self.encode_sentence_transformer(job_description)
        st_cosine = float(cosine_similarity([st_resume], [st_job])[0][0])
        st_score = _clamp_score(((st_cosine - 0.08) / 0.72) * 100.0)

        if self.scoring_mode == "bert":
            semantic_score = bert_score
        elif self.scoring_mode == "sentence-transformer":
            semantic_score = st_score
        else:
            semantic_score = round((0.45 * bert_score + 0.55 * st_score), 2)

        tfidf_score = self._tfidf_similarity(resume_text, job_description)
        skill_score = float(skill_gap["skillScore"])

        exp_bonus = 0.0
        if min_experience > 0:
            ratio = min(1.0, parsed["experienceYears"] / min_experience)
            exp_bonus = (ratio - 0.5) * 6.0  # -3 to +3 adjustment

        overall_score = _clamp_score(
            0.40 * semantic_score + 0.45 * skill_score + 0.15 * tfidf_score + exp_bonus
        )

        return {
            "overallScore": overall_score,
            "semanticScore": semantic_score,
            "bertScore": bert_score,
            "sentenceTransformerScore": st_score,
            "bertCosine": round(bert_cosine, 4),
            "sentenceTransformerCosine": round(st_cosine, 4),
            "tfidfScore": tfidf_score,
            "skillScore": skill_score,
            "shortlisted": overall_score >= self.shortlist_threshold,
            "experienceYears": parsed["experienceYears"],
            "education": parsed["education"],
            **skill_gap,
        }

    def rank_candidates(
        self,
        job_description: str,
        candidates: list[dict[str, Any]],
        required_skills: list[str] | None = None,
        preferred_skills: list[str] | None = None,
        min_experience: float = 0.0,
    ) -> list[dict[str, Any]]:
        """Rank candidate resumes for a job using Pandas and return sorted results."""
        if not candidates:
            return []

        rows: list[dict[str, Any]] = []
        for candidate in candidates:
            result = self.score_match(
                resume_text=candidate.get("resumeText", ""),
                job_description=job_description,
                required_skills=required_skills,
                preferred_skills=preferred_skills,
                min_experience=min_experience,
            )
            rows.append(
                {
                    "candidateId": candidate.get("candidateId"),
                    "resumeId": candidate.get("resumeId"),
                    "candidateName": candidate.get("candidateName"),
                    **result,
                }
            )

        df = pd.DataFrame(rows)
        df = df.sort_values(by=["overallScore", "skillScore", "semanticScore"], ascending=False)
        df["rank"] = range(1, len(df) + 1)
        return df.to_dict(orient="records")

    def recommend_jobs(
        self,
        resume_text: str,
        jobs: list[dict[str, Any]],
        applied_job_ids: list[str] | None = None,
        past_applied_texts: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        """Recommend and rank open jobs using resume match + optional past application affinity."""
        if not jobs:
            return []

        applied_set = set(applied_job_ids or [])
        affinity_vec = None
        if past_applied_texts:
            combined_past = "\n".join(past_applied_texts[:5])
            affinity_vec = self.encode_sentence_transformer(combined_past)

        rows: list[dict[str, Any]] = []
        for job in jobs:
            job_id = str(job.get("jobId", ""))
            desc = f"{job.get('title', '')}. {job.get('description', '')}"
            result = self.score_match(
                resume_text=resume_text,
                job_description=desc,
                required_skills=job.get("requiredSkills"),
                preferred_skills=job.get("preferredSkills"),
                min_experience=float(job.get("minExperience", 0) or 0),
            )

            affinity_boost = 0.0
            if affinity_vec is not None:
                job_vec = self.encode_sentence_transformer(desc)
                affinity_sim = float(cosine_similarity([affinity_vec], [job_vec])[0][0])
                affinity_boost = max(0.0, affinity_sim) * 8.0

            rec_score = _clamp_score(result["overallScore"] + affinity_boost)
            rows.append(
                {
                    "jobId": job_id,
                    "title": job.get("title"),
                    "company": job.get("company"),
                    "location": job.get("location"),
                    "alreadyApplied": job_id in applied_set,
                    "recommendationScore": rec_score,
                    **result,
                }
            )

        df = pd.DataFrame(rows)
        df = df.sort_values(by=["alreadyApplied", "recommendationScore"], ascending=[True, False])
        df["rank"] = range(1, len(df) + 1)
        return df.to_dict(orient="records")
