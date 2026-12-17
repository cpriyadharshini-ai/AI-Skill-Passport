const Certificate = require('../models/Certificate');
const { verifyCertificate, PROVIDERS } = require('../services/certificateService');
const ai = require('../services/aiClient');
const v = require('../middleware/validate');
const { HttpError } = require('../services/httpError');

function parseSkills(raw) {
  if (!raw) return [];
  let arr = raw;
  if (typeof raw === 'string') { try { arr = JSON.parse(raw); } catch (e) { arr = raw.split(','); } }
  return v.stringArray(arr.map((s) => String(s).trim()).filter(Boolean), { field: 'Skills', max: 10 });
}

async function applyVerification(cert) {
  const r = await verifyCertificate(cert);
  cert.status = r.status; cert.statusDetail = r.detail; cert.checkedUrl = r.checkedUrl; cert.checkedAt = new Date();
  if (r.providerId && r.providerId !== 'other') cert.providerId = r.providerId;
  await cert.save();
  return cert;
}

exports.providers = (req, res) => res.json({
  providers: PROVIDERS.map((p) => ({ id: p.id, name: p.name, canBuildLinkFromId: Boolean(p.template) })),
  note: 'Only links on these official hosts are checked automatically. Anything else is shown as "unsupported provider" for manual review.',
});

exports.extract = async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Upload a certificate PDF or image (field name "file").');
  res.json(await ai.extractCertificate(req.file));
};

exports.create = async (req, res) => {
  const b = req.body || {};
  const cert = new Certificate({
    user: req.user._id,
    title: v.str(b.title, { field: 'Certificate title', max: 200 }),
    providerId: v.str(b.providerId, { field: 'Provider', required: false, max: 60 }) || 'other',
    credentialId: v.str(b.credentialId, { field: 'Credential ID', required: false, max: 100 }),
    verificationUrl: v.str(b.verificationUrl, { field: 'Verification URL', required: false, max: 500 }),
    holderName: v.str(b.holderName, { field: 'Name on certificate', required: false, max: 100 }) || req.user.name,
    skills: parseSkills(b.skills),
    uploadedFileName: req.file ? req.file.originalname : undefined,
  });
  await applyVerification(cert);
  res.status(201).json({ certificate: cert });
};

exports.list = async (req, res) => res.json({ certificates: await Certificate.find({ user: req.user._id }).sort('-createdAt').lean() });

exports.reverify = async (req, res) => {
  const cert = await Certificate.findOne({ _id: v.objectId(req.params.id), user: req.user._id });
  if (!cert) throw new HttpError(404, 'Certificate not found.');
  res.json({ certificate: await applyVerification(cert) });
};

exports.remove = async (req, res) => {
  const r = await Certificate.deleteOne({ _id: v.objectId(req.params.id), user: req.user._id });
  if (!r.deletedCount) throw new HttpError(404, 'Certificate not found.');
  res.json({ ok: true });
};
