import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

MODEL_DIR = Path(os.getenv("MODEL_DIR", BASE_DIR / "models"))
DATA_DIR = BASE_DIR / "data"
MAX_UPLOAD_BYTES = 6 * 1024 * 1024
ALLOWED_RESUME_EXT = {".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"}
ALLOWED_CERT_EXT = {".pdf", ".png", ".jpg", ".jpeg"}

TESSERACT_CMD = os.getenv("TESSERACT_CMD", "").strip()
AI_SERVICE_KEY = os.getenv("AI_SERVICE_KEY", "").strip()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
SPACY_MODEL = os.getenv("SPACY_MODEL", "en_core_web_sm")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
DISABLE_EMBEDDINGS = os.getenv("DISABLE_EMBEDDINGS", "0") == "1"
