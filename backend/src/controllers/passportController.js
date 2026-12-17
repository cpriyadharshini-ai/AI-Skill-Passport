const { loadPassport, canView } = require('../services/passportService');
const { HttpError } = require('../services/httpError');
const v = require('../middleware/validate');

exports.mine = async (req, res) => res.json({ passport: await loadPassport(req.user._id), sharing: req.user.shareWithRecruiters });

exports.setSharing = async (req, res) => {
  if (typeof (req.body || {}).share !== 'boolean') throw new HttpError(400, 'share must be true or false.');
  req.user.shareWithRecruiters = req.body.share;
  await req.user.save();
  res.json({ sharing: req.user.shareWithRecruiters });
};

exports.forStudent = async (req, res) => {
  const id = v.objectId(req.params.studentId, 'student id');
  if (!(await canView(req.user, id))) throw new HttpError(403, 'This student has not shared their passport with you.');
  res.json({ passport: await loadPassport(id) });
};
