"""Skill taxonomy and career roles.

THIS FILE IS RULE-BASED DATA (a hand-written dictionary), not a trained model.
Canonical skill names MUST match backend/src/seed/roles.js.
"""
import re

SKILL_ALIASES = {
    # --- assessable skills (have question banks in the backend seed) ---
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3", "sass", "scss"],
    "JavaScript": ["javascript", "ecmascript", "es6", "vanilla js"],
    "React": ["react", "reactjs", "react.js", "react js"],
    "Node.js": ["node.js", "nodejs", "node js"],
    "Express.js": ["express.js", "expressjs", "express js"],
    "MongoDB": ["mongodb", "mongo db", "mongoose", "mongo"],
    "SQL": ["sql", "mysql", "postgresql", "postgres", "sqlite", "sql server", "mssql"],
    "Python": ["python", "python3"],
    "Git": ["git", "gitlab", "version control"],
    "Machine Learning": ["machine learning", "scikit-learn", "scikit learn", "sklearn",
                         "xgboost", "random forest", "svm", "supervised learning"],
    "Data Analysis": ["pandas", "numpy", "data analysis", "data analytics", "matplotlib",
                      "seaborn", "data visualization"],
    "Deep Learning": ["deep learning", "tensorflow", "pytorch", "keras", "neural network",
                      "neural networks", "cnn", "lstm"],
    "NLP": ["nlp", "natural language processing", "spacy", "nltk", "hugging face",
            "huggingface", "text mining"],
    # --- extra skills (extracted from resumes / used in job requirements, no assessment) ---
    "TypeScript": ["typescript"],
    "Java": ["java"],
    "C++": ["c++"],
    "C#": ["c#"],
    "PHP": ["php"],
    "Docker": ["docker"],
    "Kubernetes": ["kubernetes", "k8s"],
    "AWS": ["aws", "amazon web services"],
    "Linux": ["linux"],
    "Tailwind CSS": ["tailwind", "tailwindcss"],
    "Bootstrap": ["bootstrap"],
    "Redux": ["redux"],
    "Next.js": ["next.js", "nextjs"],
    "Angular": ["angular", "angularjs"],
    "Vue.js": ["vue", "vue.js", "vuejs"],
    "Flask": ["flask"],
    "Django": ["django"],
    "FastAPI": ["fastapi"],
    "REST API": ["rest api", "rest apis", "restful"],
    "GraphQL": ["graphql"],
    "OpenCV": ["opencv"],
    "Power BI": ["power bi", "powerbi"],
    "Excel": ["excel"],
    "Firebase": ["firebase"],
    # --- keywords added for the resume target roles (no assessments for these) ---
    "Tableau": ["tableau"],
    "Statistics": ["statistics", "statistical analysis"],
    "Data Structures": ["data structures", "dsa", "algorithms"],
    "OOP": ["oop", "oops", "object oriented", "object-oriented"],
    "Spring Boot": ["spring boot", "springboot", "spring framework"],
    "Hibernate": ["hibernate", "jpa"],
    "Selenium": ["selenium"],
    "Manual Testing": ["manual testing", "test cases", "test case", "test plan"],
    "Test Automation": ["test automation", "automation testing", "testng", "junit", "pytest", "cypress"],
    "Postman": ["postman"],
    "JIRA": ["jira"],
    "Azure": ["azure"],
    "Google Cloud": ["google cloud", "gcp"],
    "CI/CD": ["ci/cd", "jenkins", "github actions"],
    "Networking": ["computer networks", "computer networking", "tcp/ip"],
    "Cryptography": ["cryptography", "encryption"],
    "Penetration Testing": ["penetration testing", "pentesting", "ethical hacking", "kali linux"],
    "Wireshark": ["wireshark"],
    "OWASP": ["owasp"],
}

ROLE_SKILLS = {
    "Full Stack Developer": ["HTML", "CSS", "JavaScript", "React", "Node.js", "Express.js", "MongoDB", "Git"],
    "AI/ML Engineer": ["Python", "Data Analysis", "Machine Learning", "Deep Learning", "NLP", "Git"],
    "Data Analytics": ["Python", "SQL", "Excel", "Power BI", "Tableau", "Data Analysis", "Statistics"],
    "Software Development": ["Java", "Python", "Data Structures", "OOP", "SQL", "REST API", "Git"],
    "Software Testing": ["Manual Testing", "Test Automation", "Selenium", "Postman", "JIRA", "SQL", "Java"],
    "Cloud Computing": ["AWS", "Azure", "Google Cloud", "Docker", "Kubernetes", "Linux", "CI/CD"],
    "Cyber Security": ["Linux", "Networking", "Cryptography", "Penetration Testing", "Wireshark", "OWASP", "Python"],
    "Front End Development": ["HTML", "CSS", "JavaScript", "React", "Git"],
    "Python Developer": ["Python", "Flask", "Django", "SQL", "REST API", "Git"],
    "Java Developer": ["Java", "Spring Boot", "Hibernate", "SQL", "REST API", "Git"],
}

_BOUNDARY_BEFORE = r"(?<![\w+#.])"
_BOUNDARY_AFTER = r"(?![\w+#])"


def _compile():
    compiled = {}
    for skill, aliases in SKILL_ALIASES.items():
        parts = sorted({re.escape(a.lower()) for a in aliases}, key=len, reverse=True)
        compiled[skill] = re.compile(_BOUNDARY_BEFORE + "(?:" + "|".join(parts) + ")" + _BOUNDARY_AFTER)
    return compiled


_PATTERNS = _compile()


# "Excel/PDF report generation" or "export to Excel" names a file format, not the Excel skill.
_FORMAT_MENTION = re.compile(r"\bexcel\s*/\s*pdf\b|\bpdf\s*/\s*excel\b|\b(?:to|as|into)\s+excel\b")


def extract_skills(text):
    """Dictionary/regex skill extraction. Returns [{'skill': str, 'mentions': int}] sorted by mentions."""
    if not text:
        return []
    low = _FORMAT_MENTION.sub(" ", text.lower())
    found = []
    for skill, pattern in _PATTERNS.items():
        n = len(pattern.findall(low))
        if n:
            found.append({"skill": skill, "mentions": n})
    found.sort(key=lambda x: (-x["mentions"], x["skill"]))
    return found


def canonical(skill):
    """Return canonical skill name for a user-supplied name (case-insensitive), else the input."""
    low = skill.strip().lower()
    for name, aliases in SKILL_ALIASES.items():
        if low == name.lower() or low in aliases:
            return name
    return skill.strip()
