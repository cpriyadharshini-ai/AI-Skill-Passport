const CareerRole = require('../models/CareerRole');
const v = require('../middleware/validate');
const { HttpError } = require('../services/httpError');

exports.list = async (req, res) => res.json({ roles: await CareerRole.find().sort('name').lean() });

exports.select = async (req, res) => {
  const name = v.str((req.body || {}).careerRole, { field: 'Career role', max: 80 });
  const role = await CareerRole.findOne({ name });
  if (!role) throw new HttpError(404, 'Unknown career role.');
  const claimed = v.stringArray((req.body || {}).claimedSkills || [], { field: 'Claimed skills' });
  const invalid = claimed.filter((s) => !role.skills.includes(s));
  if (invalid.length) throw new HttpError(400, `These skills are not required for ${role.name}: ${invalid.join(', ')}`);
  if (!claimed.length) throw new HttpError(400, 'Select at least one skill you claim to have.');
  req.user.careerRole = role.name;
  req.user.claimedSkills = claimed;
  await req.user.save();
  res.json({ user: req.user.toSafe(), requiredSkills: role.skills });
};
