"""Candidate details from an uploaded certificate (OCR text, QR codes, URLs, ID-like strings).

IMPORTANT: this only EXTRACTS candidates. Extraction is never proof of authenticity; the backend
decides a verification status only by checking an official provider URL.
"""
import io
import re
from pathlib import Path

from .text_extract import ExtractError, ocr_image, render_pdf_pages, _pdf_text

URL_RE = re.compile(r"https?://[^\s<>\"')]+", re.I)
ID_RE = re.compile(
    r"(?:credential|certificate|cert|verification|verify|licen[cs]e|id|no)[\s.#:]*"
    r"(?:id|no|number|code)?[\s.#:\-]*([A-Z0-9][A-Z0-9\-_]{6,40})", re.I)


def _decode_qr(pil_image):
    try:
        import cv2
        import numpy as np

        arr = cv2.cvtColor(np.array(pil_image.convert("RGB")), cv2.COLOR_RGB2BGR)
        data, _, _ = cv2.QRCodeDetector().detectAndDecode(arr)
        return [data] if data else []
    except Exception:
        return []


def extract_certificate(filename, data):
    ext = Path(filename or "").suffix.lower()
    text, images, methods = "", [], []
    if ext == ".pdf":
        text = _pdf_text(data)
        methods.append("pdf-text")
        try:
            images = render_pdf_pages(data, max_pages=2)
        except Exception:
            images = []
    elif ext in {".png", ".jpg", ".jpeg"}:
        from PIL import Image

        try:
            img = Image.open(io.BytesIO(data))
            img.load()
        except Exception as exc:
            raise ExtractError(f"Could not read image: {exc}")
        images = [img]
    else:
        raise ExtractError("Unsupported certificate file type. Use PDF, PNG or JPG.")

    qr_values, warnings = [], []
    for im in images:
        qr_values += _decode_qr(im)
    if len(text.strip()) < 30 and images:
        try:
            text = "\n".join(ocr_image(im) for im in images)
            methods.append("ocr-tesseract")
        except ExtractError as exc:
            warnings.append(str(exc))
    if qr_values:
        methods.append("qr-opencv")

    urls = list(dict.fromkeys(URL_RE.findall(text) + [v for v in qr_values if v.lower().startswith("http")]))
    ids = list(dict.fromkeys(m.group(1) for m in ID_RE.finditer(text)))[:8]
    return {
        "urls": urls[:8],
        "qr_values": qr_values,
        "credential_id_candidates": ids,
        "text_preview": text.strip()[:600],
        "methods": methods,
        "warnings": warnings,
        "note": "Extraction is NOT verification. Verify via the issuer's official page.",
    }
