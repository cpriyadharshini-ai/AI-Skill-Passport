const multer = require('multer');
const path = require('path');
const { HttpError } = require('../services/httpError');

const RESUME_EXT = new Set(['.pdf', '.docx', '.txt', '.png', '.jpg', '.jpeg']);
const CERT_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

function makeUpload(allowed) {
  return multer({
    storage: multer.memoryStorage(), // files are kept in memory and forwarded to the AI service; not written to disk
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!allowed.has(ext)) return cb(new HttpError(400, `Unsupported file type ${ext || '(none)'}. Allowed: ${[...allowed].join(', ')}`));
      cb(null, true);
    },
  });
}

module.exports = { resumeUpload: makeUpload(RESUME_EXT), certUpload: makeUpload(CERT_EXT) };
