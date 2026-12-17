"""Resume parsing.

RULE-BASED: regex + section-heading heuristics + dictionary skill matching.
OPTIONAL ML (pre-trained, only when spaCy + model are installed): named entities (PERSON, ORG)
for the candidate name and organisation names. No resume-specific model is trained here.
"""
import logging
import re

from . import config
from .taxonomy import extract_skills

log = logging.getLogger("asv_ai.parser")

SECTION_PATTERNS = {
    "summary": r"(summary|objective|profile|about me|career objective|professional summary)",
    "education": r"(education|academic (background|qualifications?)|qualifications?)",
    "skills": r"((technical |key |core )?skills|technologies|tech stack|skill set)",
    "projects": r"((academic |personal |key )?projects?)",
    "experience": r"((work |professional )?experience|employment( history)?|internships?|work history)",
    "certifications": r"(certifications?|certificates?|licenses?( (&|and) certifications?)?|courses)",
    "achievements": r"(achievements?|awards?|accomplishments|honou?rs)",
    "links": r"(links?|contact( details| info)?|social( links)?|references?)",
}
_SECTION_RES = {k: re.compile(r"^\s*(?:" + v + r")\s*:?\s*$", re.I) for k, v in SECTION_PATTERNS.items()}
_BULLET = re.compile(r"^\s*[\u2022\u25cf\u25aa\u2023\-\*\u2013>•]+\s*")
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}")
LINKEDIN_RE = re.compile(r"(?:https?://)?(?:www\.)?linkedin\.com/[\w\-/%.]+", re.I)
GITHUB_RE = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[\w\-.]+", re.I)
DEGREE_RE = re.compile(
    r"\b(b\.?\s?tech|b\.?\s?e\.?|bachelor[\w\s]*|m\.?\s?tech|master[\w\s]*|m\.?\s?e\.?|mba|b\.?\s?sc|m\.?\s?sc|"
    r"bca|mca|diploma|ph\.?d|hsc|sslc|higher secondary)\b", re.I)
INSTITUTION_RE = re.compile(r"\b(college|university|institute|school|academy|polytechnic)\b", re.I)
CGPA_RE = re.compile(r"(?:cgpa|gpa)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)|(\d(?:\.\d{1,2})?)\s*/\s*10\b", re.I)
DATE_RE = re.compile(
    r"((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}|\b(19|20)\d{2}\b)", re.I)
ROLE_WORDS = re.compile(r"\b(intern|developer|engineer|analyst|trainee|associate|assistant|consultant|"
                        r"scientist|designer|tester|administrator)\b", re.I)
INTERN_RE = re.compile(r"\bintern(ship)?s?\b", re.I)

_nlp = None
_nlp_tried = False


def _get_spacy():
    global _nlp, _nlp_tried
    if _nlp_tried:
        return _nlp
    _nlp_tried = True
    try:
        import spacy

        _nlp = spacy.load(config.SPACY_MODEL)
    except Exception as exc:
        log.warning("spaCy unavailable (%s). Using rule-based name/organisation heuristics only.", exc)
        _nlp = None
    return _nlp


def _heading_of(line):
    if len(line) > 40:
        return None
    clean = _BULLET.sub("", line).strip()
    for name, rx in _SECTION_RES.items():
        if rx.match(clean):
            return name
    return None


def _sectioned_lines(text):
    """[(section or None, line)] with heading lines removed."""
    out, current = [], None
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        h = _heading_of(line)
        if h:
            current = h
            continue
        out.append((current, line))
    return out


# Skills are NOT scanned in these sections: a degree name ("... and Machine Learning") or a profile URL
# is not evidence that the candidate lists that skill.
SKILL_SCAN_EXCLUDED = {"education", "links"}


def extract_resume_skills(text):
    found = {}
    for sec, line in _sectioned_lines(text):
        if sec in SKILL_SCAN_EXCLUDED:
            continue
        for item in extract_skills(line):
            d = found.setdefault(item["skill"], {"skill": item["skill"], "mentions": 0, "found_in": set()})
            d["mentions"] += item["mentions"]
            d["found_in"].add(sec or "header")
    out = []
    for d in found.values():
        out.append({"skill": d["skill"], "mentions": d["mentions"], "found_in": sorted(d["found_in"]),
                    "in_skills_section": "skills" in d["found_in"]})
    out.sort(key=lambda x: (not x["in_skills_section"], -x["mentions"], x["skill"]))
    return out


def split_sections(text):
    """Return ({section: [lines]}, [headings found in order])."""
    sections, order, current = {}, [], None
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        matched = None
        if len(line) <= 40:
            clean = _BULLET.sub("", line).strip()
            for name, rx in _SECTION_RES.items():
                if rx.match(clean):
                    matched = name
                    break
        if matched:
            current = matched
            if matched not in sections:
                sections[matched] = []
                order.append(matched)
            continue
        if current:
            sections[current].append(line)
    return sections, order


def _name_like(s):
    s = s.strip().strip("|,-")
    if not s or "@" in s or ":" in s or any(ch.isdigit() for ch in s) or len(s) > 50:
        return None
    if s.lower() in {"resume", "curriculum vitae", "cv"}:
        return None
    words = s.split()
    if not (1 <= len(words) <= 4) or not all(re.fullmatch(r"[A-Za-z.'-]+", w) for w in words):
        return None
    if any(rx.match(s) for rx in _SECTION_RES.values()) or extract_skills(s):
        return None
    return s


def _guess_name(text):
    """1) the line next to the email/phone line (PDF text order often puts the header last),
    2) otherwise the first name-like line in the first 10 lines."""
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    for i, line in enumerate(lines):
        if EMAIL_RE.search(line):
            for j in (i - 1, i + 1, i - 2, i + 2):
                if 0 <= j < len(lines):
                    n = _name_like(lines[j])
                    if n:
                        return n
    for line in lines[:10]:
        n = _name_like(line)
        if n:
            return n
    return None


def _spacy_entities(text):
    nlp = _get_spacy()
    if nlp is None:
        return {"method": "unavailable (rule-based heuristics used)", "person": None, "organisations": []}
    doc = nlp(text[:5000])
    persons = [e.text for e in doc.ents if e.label_ == "PERSON"]
    orgs = []
    for e in doc.ents:
        if e.label_ == "ORG" and e.text not in orgs:
            orgs.append(e.text)
    return {"method": f"spacy:{config.SPACY_MODEL}", "person": persons[0] if persons else None,
            "organisations": orgs[:10]}


def parse_resume(text):
    text = text or ""
    sections, order = split_sections(text)
    low = text.lower()

    emails = EMAIL_RE.findall(text)
    phones = [p.strip() for p in PHONE_RE.findall(text) if len(re.sub(r"\D", "", p)) >= 10]
    contact = {
        "email": emails[0] if emails else None,
        "phone": phones[0] if phones else None,
        "linkedin": (LINKEDIN_RE.search(text).group(0) if LINKEDIN_RE.search(text) else None),
        "github": (GITHUB_RE.search(text).group(0) if GITHUB_RE.search(text) else None),
    }

    skills = extract_resume_skills(text)

    edu_lines = sections.get("education", [])
    education = []
    for line in edu_lines:
        if DEGREE_RE.search(line) or INSTITUTION_RE.search(line) or CGPA_RE.search(line):
            m = DEGREE_RE.search(line)
            education.append({"line": line[:200], "degree": m.group(0).strip() if m else None})
    education = education[:6]
    cg = CGPA_RE.search("\n".join(edu_lines) or text)
    cgpa = None
    if cg:
        cgpa = float(cg.group(1) or cg.group(2))

    proj_lines = sections.get("projects", [])
    tech_rx = re.compile(r"^(technologies|technology|tech stack|tools|stack|built with)\b", re.I)
    titles = [l for i, l in enumerate(proj_lines[:-1])
              if tech_rx.match(proj_lines[i + 1]) and not tech_rx.match(l) and not _BULLET.match(l) and len(l) <= 120]
    if not titles:
        titles = [l for l in proj_lines if not _BULLET.match(l) and len(l) <= 100
                  and not tech_rx.match(l)
                  and "http" not in l.lower() and "@" not in l and ":" not in l]
    bullets = [l for l in proj_lines if _BULLET.match(l)]
    projects_count = len(titles) if titles else (1 if bullets else 0)
    projects = [{"title": t[:120]} for t in titles[:8]]

    exp_lines = sections.get("experience", [])
    exp_entries = [l[:200] for l in exp_lines if (DATE_RE.search(l) or ROLE_WORDS.search(l)) and not _BULLET.match(l)][:8]
    internship = bool(INTERN_RE.search(text))

    ents = _spacy_entities(text)
    person = ents["person"]
    if person and extract_skills(person):   # e.g. spaCy may tag "Java" as a PERSON
        person = None
    name = _guess_name(text) or person

    return {
        "name": name,
        "contact": contact,
        "sections_found": order,
        "skills": skills,
        "education": education,
        "cgpa": cgpa,
        "projects": projects,
        "projects_count": projects_count,
        "experience": {"entries": exp_entries, "internship_mentioned": internship,
                       "has_experience_section": "experience" in sections},
        "certifications": sections.get("certifications", [])[:10],
        "entities": ents,
        "word_count": len(re.findall(r"\w+", low)),
        "method": "rule-based parsing (regex + heading heuristics + skill dictionary)",
    }
