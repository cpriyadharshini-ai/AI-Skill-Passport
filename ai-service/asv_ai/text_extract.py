"""Text extraction from resumes / certificates (PDF, DOCX, TXT, images).

Method used is always returned so the UI can show it:
  pdf-text (pypdf) | docx (python-docx) | txt | ocr-tesseract
OCR needs the Tesseract program installed on the machine (see README).
"""
import io
import os
from pathlib import Path

from . import config


class ExtractError(Exception):
    pass


def _configure_tesseract():
    import pytesseract

    if config.TESSERACT_CMD:
        pytesseract.pytesseract.tesseract_cmd = config.TESSERACT_CMD
    return pytesseract


def ocr_image(pil_image):
    try:
        pytesseract = _configure_tesseract()
        return pytesseract.image_to_string(pil_image)
    except Exception as exc:
        raise ExtractError(
            "OCR failed. Install Tesseract OCR and set TESSERACT_CMD in ai-service/.env "
            f"if it is not on PATH. Details: {exc}"
        )


def _pdf_text(data):
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise ExtractError("PDF is password protected.")
        return "\n".join((p.extract_text() or "") for p in reader.pages)
    except ExtractError:
        raise
    except Exception as exc:
        raise ExtractError(f"Could not read PDF: {exc}")


def render_pdf_pages(data, max_pages=3, scale=2.0):
    import pypdfium2 as pdfium

    pdf = pdfium.PdfDocument(data)
    images = []
    for i in range(min(len(pdf), max_pages)):
        images.append(pdf[i].render(scale=scale).to_pil())
    return images


def _docx_text(data):
    from docx import Document

    try:
        doc = Document(io.BytesIO(data))
    except Exception as exc:
        raise ExtractError(f"Could not read DOCX: {exc}")
    parts = [p.text for p in doc.paragraphs]
    for table in doc.tables:
        for row in table.rows:
            parts.append(" | ".join(c.text for c in row.cells))
    return "\n".join(parts)


def extract_text(filename, data):
    """Return (text, method). Raises ExtractError for unsupported/unreadable files."""
    ext = Path(filename or "").suffix.lower()
    if ext == ".txt":
        return data.decode("utf-8", errors="ignore"), "txt"
    if ext == ".docx":
        return _docx_text(data), "docx"
    if ext == ".pdf":
        text = _pdf_text(data)
        if len(text.strip()) >= 50:
            return text, "pdf-text"
        # Probably a scanned PDF -> OCR fallback
        try:
            pages = render_pdf_pages(data)
        except Exception as exc:
            raise ExtractError(f"PDF has no text layer and could not be rendered for OCR: {exc}")
        ocr = "\n".join(ocr_image(p) for p in pages)
        return ocr, "ocr-tesseract"
    if ext in {".png", ".jpg", ".jpeg"}:
        from PIL import Image

        try:
            img = Image.open(io.BytesIO(data))
            img.load()
        except Exception as exc:
            raise ExtractError(f"Could not read image: {exc}")
        return ocr_image(img), "ocr-tesseract"
    raise ExtractError(f"Unsupported file type '{ext}'. Use PDF, DOCX, TXT, PNG or JPG.")
