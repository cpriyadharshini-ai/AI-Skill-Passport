"""Semantic similarity.

ML component (pre-trained, NOT trained by this project):
  Sentence Transformers (default all-MiniLM-L6-v2) cosine similarity, if installed + downloadable.
Fallback (classical NLP, fitted on the two texts only): TF-IDF cosine similarity.
Every result reports which method produced it.
"""
import logging

from . import config

log = logging.getLogger("asv_ai.similarity")


class Similarity:
    def __init__(self):
        self._model = None
        self._tried = False
        self.method = "tfidf-cosine"

    def _load(self):
        if self._tried:
            return
        self._tried = True
        if config.DISABLE_EMBEDDINGS:
            return
        try:
            from sentence_transformers import SentenceTransformer  # heavy import, lazy

            self._model = SentenceTransformer(config.EMBEDDING_MODEL)
            self.method = f"sentence-transformers:{config.EMBEDDING_MODEL}"
        except Exception as exc:  # not installed, offline, etc.
            log.warning("Sentence Transformers unavailable, using TF-IDF fallback: %s", exc)
            self._model = None

    def status(self):
        self._load()
        return {"method": self.method, "embeddings_active": self._model is not None}

    def score(self, a, b):
        """Return (similarity in [0,1], method_name)."""
        a, b = (a or "").strip(), (b or "").strip()
        if not a or not b:
            return 0.0, "empty-input"
        self._load()
        if self._model is not None:
            try:
                emb = self._model.encode([a, b], normalize_embeddings=True)
                sim = float(emb[0] @ emb[1])
                return max(0.0, min(1.0, sim)), self.method
            except Exception as exc:
                log.warning("Embedding failed, falling back to TF-IDF: %s", exc)
        return self._tfidf(a, b), "tfidf-cosine"

    @staticmethod
    def _tfidf(a, b):
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity

        try:
            m = TfidfVectorizer(stop_words="english").fit_transform([a, b])
            return float(cosine_similarity(m[0], m[1])[0][0])
        except ValueError:  # empty vocabulary
            return 0.0


similarity = Similarity()
