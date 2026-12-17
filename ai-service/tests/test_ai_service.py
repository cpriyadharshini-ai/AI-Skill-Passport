"""Run from ai-service/:  python -m unittest discover -s tests -v
Uses only the standard library test runner. Tests that need optional libraries skip themselves."""
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["DISABLE_EMBEDDINGS"] = "1"   # tests must not download models
os.environ["AI_SERVICE_KEY"] = ""

from asv_ai import config, evaluation, matching, role_classifier  # noqa: E402
from asv_ai.ats import ats_analyze  # noqa: E402
from asv_ai.resume_parser import parse_resume, split_sections  # noqa: E402
from asv_ai.taxonomy import canonical, extract_skills  # noqa: E402
from asv_ai.text_extract import ExtractError, extract_text  # noqa: E402

SAMPLE = """Asha Kumar
asha.k@example.com | +91 98765 43210 | github.com/ashak | linkedin.com/in/ashak

SUMMARY
Final year student interested in web development.

EDUCATION
B.Tech Artificial Intelligence and Machine Learning, Example Engineering College, CGPA: 8.4

SKILLS
HTML, CSS, JavaScript, React, Node.js, Express.js, MongoDB, Git

PROJECTS
Portfolio Website
- Built with React and CSS, deployed online
Chat App
- Used Node.js, Express.js and MongoDB

INTERNSHIPS
Web Developer Intern, Sample Pvt Ltd, Jun 2025 - Aug 2025
- Fixed UI bugs using React
""" + ("Worked on many features and learned teamwork. " * 30)


class TaxonomyTests(unittest.TestCase):
    def names(self, text):
        return {s["skill"] for s in extract_skills(text)}

    def test_java_not_javascript(self):
        self.assertEqual(self.names("Core Java only"), {"Java"})
        self.assertEqual(self.names("JavaScript only"), {"JavaScript"})

    def test_nosql_not_sql_and_aliases(self):
        self.assertNotIn("SQL", self.names("NoSQL concepts"))
        self.assertIn("SQL", self.names("MySQL and PostgreSQL"))
        self.assertIn("Node.js", self.names("built with nodejs"))
        self.assertIn("C++", self.names("Knows C++, Python."))

    def test_github_url_is_not_git_skill(self):
        self.assertNotIn("Git", self.names("see github.com/someone"))

    def test_all_role_skills_are_known_keywords(self):
        from asv_ai.taxonomy import ROLE_SKILLS, SKILL_ALIASES

        self.assertEqual(len(ROLE_SKILLS), 10)
        for role, skills in ROLE_SKILLS.items():
            for skill in skills:
                self.assertIn(skill, SKILL_ALIASES, f"{role}: {skill}")

    def test_canonical(self):
        self.assertEqual(canonical("reactjs"), "React")
        self.assertEqual(canonical("  html "), "HTML")


class ParserAtsTests(unittest.TestCase):
    def setUp(self):
        self.parsed = parse_resume(SAMPLE)

    def test_sections_and_contact(self):
        secs, order = split_sections(SAMPLE)
        for s in ("summary", "education", "skills", "projects", "experience"):
            self.assertIn(s, order)
        self.assertEqual(self.parsed["contact"]["email"], "asha.k@example.com")
        self.assertTrue(self.parsed["contact"]["github"])
        self.assertEqual(self.parsed["cgpa"], 8.4)
        self.assertTrue(self.parsed["experience"]["internship_mentioned"])
        self.assertEqual(self.parsed["projects_count"], 2)

    def test_ats_with_role(self):
        res = ats_analyze(self.parsed, SAMPLE, ["HTML", "CSS", "JavaScript", "React", "Git", "Docker"])
        self.assertGreater(res["score"], 50)
        self.assertEqual(res["missing_keywords"], ["Docker"])
        self.assertTrue(any("Docker" in t for t in res["suggestions"]))
        self.assertIn("rule-based", res["method"])

    def test_ats_without_target_rescales(self):
        res = ats_analyze(self.parsed, SAMPLE)
        self.assertEqual(res["scored_out_of"], 55)
        self.assertLessEqual(res["score"], 100)

    def test_name_at_bottom_and_project_count(self):
        # PDF text order can put the header (name + contact) at the END of the text.
        text = ("Summary\nWeb developer skilled in Java and React.\nProjects\nAI Expense Tracker\n"
                "Technologies: Python, SQLite\n- Built a tracker\nPersonal Portfolio\nTechnologies: HTML, CSS\n- Built a site\n"
                "Links:\nGitHub: https://github.com/someone\nAsha Kumar C\n9363340535 | asha@example.com | Chennai")
        p = parse_resume(text)
        self.assertEqual(p["name"], "Asha Kumar C")
        self.assertEqual(p["projects_count"], 2)

    def test_skills_ignore_degree_name_and_excel_format(self):
        text = ("Education\nB.Tech - Artificial Intelligence and Machine Learning | 05/2027\n"
                "Skills\nHTML, CSS, React.js\nProjects\nTracker\nTechnologies: Python, SQLite\n"
                "Implemented Excel/PDF report generation\nPlanner\nTechnologies: React.js\nLinks\nGitHub: https://github.com/x")
        p = parse_resume(text)
        names = {s["skill"] for s in p["skills"]}
        self.assertNotIn("Machine Learning", names)   # only in the degree name
        self.assertNotIn("Excel", names)              # file format, not a skill
        self.assertIn("React", names)
        sql = next(s for s in p["skills"] if s["skill"] == "SQL")
        self.assertFalse(sql["in_skills_section"])    # mentioned in a project, not in Skills
        self.assertEqual(p["projects_count"], 2)      # titles found even without bullet points

    def test_tip_for_skills_used_only_in_projects(self):
        text = "Skills\nHTML, CSS\nProjects\nTracker\nTechnologies: Python, Flask\n- Built it\n" + "word " * 300
        p = parse_resume(text)
        res = ats_analyze(p, text, ["HTML", "CSS"])
        self.assertTrue(any("not in your Skills section" in t and "Python" in t for t in res["suggestions"]))

    def test_role_classifier_ignores_education_section(self):
        from app import _classifier_text

        text = "Education\nB.Tech in Artificial Intelligence and Machine Learning\nSkills\nHTML, CSS\nLinks\nGitHub: x"
        out = _classifier_text(text)
        self.assertIn("HTML", out)
        self.assertNotIn("Machine Learning", out)
        self.assertEqual(_classifier_text("no headings here"), "no headings here")

    def test_empty_resume_low_score(self):
        res = ats_analyze(parse_resume("hello"), "hello", ["React"])
        self.assertLess(res["score"], 20)


class MatchingTests(unittest.TestCase):
    def test_skill_match(self):
        m = matching.skill_match(["React", "CSS", "HTML", "Git"], ["React", "CSS"], ["HTML", "React"])
        self.assertEqual(m["verified_match_pct"], 50.0)
        self.assertEqual(m["evidence_match_pct"], 75.0)
        self.assertEqual(m["missing_skills"], ["HTML", "Git"])

    def test_empty_required(self):
        self.assertEqual(matching.skill_match([], ["React"])["verified_match_pct"], 0.0)

    def test_recommend_order(self):
        jobs = [{"id": "a", "title": "A", "required_skills": ["Python", "NLP"], "description": "nlp work"},
                {"id": "b", "title": "B", "required_skills": ["React", "CSS"], "description": "web ui"}]
        res = matching.recommend(["React", "CSS"], [], jobs)
        self.assertEqual(res[0]["job_id"], "b")
        self.assertEqual(res[0]["rank"], 1)
        self.assertEqual(res[1]["verified_match_pct"], 0.0)


class ExtractTests(unittest.TestCase):
    def test_txt_and_unsupported(self):
        text, method = extract_text("a.txt", b"hello world")
        self.assertEqual(method, "txt")
        with self.assertRaises(ExtractError):
            extract_text("a.exe", b"x")

    def test_docx_roundtrip(self):
        from docx import Document

        d = Document()
        d.add_paragraph("SKILLS")
        d.add_paragraph("Python, pandas")
        buf = io.BytesIO()
        d.save(buf)
        text, method = extract_text("cv.docx", buf.getvalue())
        self.assertEqual(method, "docx")
        self.assertIn("Python", text)

    def test_pdf_text_layer(self):
        try:
            from reportlab.pdfgen import canvas  # optional, may be missing
        except ImportError:
            self.skipTest("reportlab not installed")
        buf = io.BytesIO()
        c = canvas.Canvas(buf)
        c.drawString(72, 750, "Skills: Python, React and a long enough line of text to pass the threshold ok")
        c.save()
        text, method = extract_text("cv.pdf", buf.getvalue())
        self.assertEqual(method, "pdf-text")

    def test_image_ocr(self):
        import shutil

        if not (shutil.which("tesseract") or config.TESSERACT_CMD):
            self.skipTest("tesseract not installed")
        from PIL import Image, ImageDraw, ImageFont

        img = Image.new("RGB", (900, 120), "white")
        d = ImageDraw.Draw(img)
        try:
            font = ImageFont.load_default(size=40)
        except TypeError:
            font = ImageFont.load_default()
        d.text((20, 30), "Python React Developer", fill="black", font=font)
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        text, method = extract_text("scan.png", buf.getvalue())
        self.assertEqual(method, "ocr-tesseract")
        self.assertIn("python", text.lower())


class ClassifierTests(unittest.TestCase):
    def test_train_and_classify_in_temp_dir(self):
        with tempfile.TemporaryDirectory() as tmp:
            old = config.MODEL_DIR
            config.MODEL_DIR = Path(tmp)
            role_classifier.reset_cache()
            try:
                self.assertFalse(role_classifier.classify("react css")["trained"])
                m = role_classifier.train(save=True, per_role=60)
                self.assertTrue(m["trained"])
                self.assertIn("SYNTHETIC", m["training_data"])
                self.assertGreater(m["accuracy"], 0.5)
                role_classifier.reset_cache()
                out = role_classifier.classify("skills: pytorch, scikit-learn, nlp, tensorflow, machine learning")
                self.assertTrue(out["trained"])
                self.assertEqual(out["predictions"][0]["role"], "AI/ML Engineer")
                self.assertEqual(len(m["per_role"]), 10)
            finally:
                config.MODEL_DIR = old
                role_classifier.reset_cache()

    def test_skill_extraction_evaluation_runs(self):
        r = evaluation.evaluate_skill_extraction()
        self.assertEqual(r["documents"], 6)
        self.assertGreaterEqual(r["f1"], 0.8)


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from app import create_app

        cls.client = create_app().test_client()

    def test_health(self):
        r = self.client.get("/health")
        self.assertEqual(r.status_code, 200)
        self.assertIn("components", r.get_json())

    def test_skills_extract_validation(self):
        self.assertEqual(self.client.post("/skills/extract", json={}).status_code, 400)
        r = self.client.post("/skills/extract", json={"text": "React and Node.js"})
        self.assertEqual({s["skill"] for s in r.get_json()["skills"]}, {"React", "Node.js"})

    def test_skills_extract_batch(self):
        r = self.client.post("/skills/extract-batch", json={"texts": ["Need React and Node.js", "Python, SQL", 5]})
        out = r.get_json()["results"]
        self.assertEqual([{s["skill"] for s in x} for x in out], [{"React", "Node.js"}, {"Python", "SQL"}, set()])
        self.assertEqual(self.client.post("/skills/extract-batch", json={"texts": "x"}).status_code, 400)

    def test_resume_analyze_text_and_upload(self):
        r = self.client.post("/resume/analyze-text", json={"text": SAMPLE, "target_role": "Front End Development"})
        self.assertEqual(r.status_code, 200)
        body = r.get_json()
        self.assertIn("ats", body)
        self.assertEqual(body["ats"]["target_skills"], ["HTML", "CSS", "JavaScript", "React", "Git"])
        r2 = self.client.post("/resume/analyze", data={"file": (io.BytesIO(SAMPLE.encode()), "cv.txt"),
                                                        "target_role": "Full Stack Developer"},
                              content_type="multipart/form-data")
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(r2.get_json()["extraction"]["method"], "txt")

    def test_bad_uploads(self):
        self.assertEqual(self.client.post("/resume/analyze", data={}, content_type="multipart/form-data").status_code, 400)
        r = self.client.post("/resume/analyze", data={"file": (io.BytesIO(b"x"), "evil.exe")}, content_type="multipart/form-data")
        self.assertEqual(r.status_code, 400)
        r = self.client.post("/resume/analyze", data={"file": (io.BytesIO(b"too short"), "a.txt")}, content_type="multipart/form-data")
        self.assertEqual(r.status_code, 422)

    def test_match_jobs(self):
        r = self.client.post("/match/jobs", json={"candidate": {"verified": ["React"], "supported": []},
                                                  "jobs": [{"id": "1", "title": "UI", "required_skills": ["React", "CSS"]}]})
        self.assertEqual(r.get_json()["results"][0]["verified_match_pct"], 50.0)
        self.assertEqual(self.client.post("/match/jobs", json={}).status_code, 400)

    def test_api_key_enforced(self):
        from asv_ai import config as cfg
        from app import create_app

        cfg.AI_SERVICE_KEY = "k123"
        try:
            c = create_app().test_client()
            self.assertEqual(c.post("/skills/extract", json={"text": "react"}).status_code, 401)
            ok = c.post("/skills/extract", json={"text": "react"}, headers={"X-AI-Service-Key": "k123"})
            self.assertEqual(ok.status_code, 200)
        finally:
            cfg.AI_SERVICE_KEY = ""


if __name__ == "__main__":
    unittest.main()
