"""Resume file text extraction and structured section parsing."""

from __future__ import annotations

import io
import re
from datetime import datetime
from pathlib import Path
from typing import Any

from docx import Document
from pypdf import PdfReader

SECTION_HEADERS = {
    "summary": ("summary", "objective", "profile", "about me"),
    "skills": ("skills", "technical skills", "core competencies", "technologies", "tech stack"),
    "experience": ("experience", "work experience", "employment", "internship", "internships"),
    "education": ("education", "academic", "qualifications", "degrees"),
    "projects": ("projects", "key projects", "academic projects", "personal projects"),
    "certifications": ("certifications", "certificates", "awards", "achievements"),
}

DEGREE_PATTERN = re.compile(
    r"\b(B\.?Tech|B\.?E\.?|B\.?Sc|B\.?C\.?A|M\.?Tech|M\.?E\.?|M\.?Sc|M\.?C\.?A|MBA|Ph\.?D|"
    r"Bachelor(?:'s)?|Master(?:'s)?|Diploma)\b[^\n]{0,80}",
    re.IGNORECASE,
)
EMAIL_PATTERN = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_PATTERN = re.compile(r"(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}|\d{10})")
EXPLICIT_YEARS_PATTERN = re.compile(r"\b(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b", re.IGNORECASE)
YEAR_RANGE_PATTERN = re.compile(r"\b(20\d{2}|19\d{2})\s*[-–to]+\s*(20\d{2}|19\d{2}|present|current)\b", re.IGNORECASE)


def extract_text_from_bytes(file_bytes: bytes, filename: str) -> str:
    """Extract plain text from PDF, DOCX, or TXT file bytes."""
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return clean_text("\n".join(pages))
    if ext in (".docx", ".doc"):
        doc = Document(io.BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    paragraphs.append(row_text)
        return clean_text("\n".join(paragraphs))
    if ext in (".txt", ".md"):
        return clean_text(file_bytes.decode("utf-8", errors="ignore"))
    raise ValueError(f"Unsupported resume file format: '{ext}'. Use PDF, DOCX, or TXT.")


def clean_text(text: str) -> str:
    """Normalize line endings and collapse excess whitespace."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    cleaned = "\n".join(line for line in lines if line)
    return cleaned.strip()


def detect_sections(text: str) -> dict[str, str]:
    """Split resume text into common logical sections by heading keywords."""
    sections: dict[str, list[str]] = {"header": []}
    current_section = "header"

    for line in text.split("\n"):
        normalized = re.sub(r"[:\-_|]+$", "", line.strip().lower())
        matched_section = None
        if len(normalized.split()) <= 5:
            for section_name, keywords in SECTION_HEADERS.items():
                if normalized in keywords:
                    matched_section = section_name
                    break
        if matched_section:
            current_section = matched_section
            sections.setdefault(current_section, [])
        else:
            sections.setdefault(current_section, []).append(line)

    return {name: "\n".join(content).strip() for name, content in sections.items() if "\n".join(content).strip()}


def estimate_experience_years(text: str, experience_section: str = "") -> float:
    """Estimate total years of experience from explicit mentions or year ranges."""
    search_text = experience_section or text
    explicit = [int(m) for m in EXPLICIT_YEARS_PATTERN.findall(text) if int(m) <= 40]
    current_year = datetime.now().year
    span_years = 0
    for start_str, end_str in YEAR_RANGE_PATTERN.findall(search_text):
        start_y = int(start_str)
        end_y = current_year if end_str.lower() in ("present", "current") else int(end_str)
        if 1970 <= start_y <= end_y <= current_year + 1:
            span_years += max(0, end_y - start_y)

    best_explicit = max(explicit) if explicit else 0
    return float(min(40, max(best_explicit, span_years)))


def extract_education(text: str, education_section: str = "") -> list[str]:
    """Extract degree/education lines without duplicates."""
    target = education_section or text
    matches = [m.group(0).strip() for m in DEGREE_PATTERN.finditer(target)]
    seen: set[str] = set()
    unique: list[str] = []
    for item in matches:
        key = item.lower()
        if key not in seen:
            seen.add(key)
            unique.append(item)
    return unique[:6]


def parse_resume_text(raw_text: str) -> dict[str, Any]:
    """Parse cleaned resume text into structured metadata."""
    cleaned = clean_text(raw_text)
    sections = detect_sections(cleaned)
    emails = EMAIL_PATTERN.findall(cleaned)
    phones = PHONE_PATTERN.findall(cleaned)
    experience_years = estimate_experience_years(cleaned, sections.get("experience", ""))
    education = extract_education(cleaned, sections.get("education", ""))

    return {
        "cleanedText": cleaned,
        "wordCount": len(cleaned.split()),
        "sections": list(sections.keys()),
        "email": emails[0] if emails else None,
        "phone": phones[0] if phones else None,
        "experienceYears": experience_years,
        "education": education,
    }
