const bcrypt = require('bcryptjs');
const User = require('../models/User');
const v = require('../middleware/validate');
const { signToken } = require('../middleware/auth');
const { HttpError } = require('../services/httpError');

exports.register = async (req, res) => {
  const b = req.body || {};
  const role = b.role === 'hr' ? 'hr' : 'student'; // college accounts are created by the seed script only
  const data = {
    name: v.str(b.name, { field: 'Name', max: 100 }),
    email: v.email(b.email),
    role,
    collegeName: v.str(b.collegeName, { field: 'College', required: false, max: 150 }),
    department: v.str(b.department, { field: 'Department', required: false, max: 100 }),
    company: role === 'hr' ? v.str(b.company, { field: 'Company', max: 150 }) : undefined,
  };
  const password = v.password(b.password);
  if (await User.findOne({ email: data.email })) throw new HttpError(409, 'An account with this email already exists.');
  const user = await User.create({ ...data, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: signToken(user), user: user.toSafe() });
};

exports.login = async (req, res) => {
  const email = v.email((req.body || {}).email);
  const password = v.str((req.body || {}).password, { field: 'Password', max: 100 });
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new HttpError(401, 'Invalid email or password.');
  res.json({ token: signToken(user), user: user.toSafe() });
};

exports.me = async (req, res) => res.json({ user: req.user.toSafe() });

exports.updateMe = async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  if (b.name !== undefined) u.name = v.str(b.name, { field: 'Name', max: 100 });
  if (b.collegeName !== undefined) u.collegeName = v.str(b.collegeName, { field: 'College', required: false, max: 150 });
  if (b.department !== undefined) u.department = v.str(b.department, { field: 'Department', required: false, max: 100 });
  if (b.company !== undefined && u.role === 'hr') u.company = v.str(b.company, { field: 'Company', max: 150 });
  if (typeof b.emailNotifications === 'boolean') u.emailNotifications = b.emailNotifications;
  await u.save();
  res.json({ user: u.toSafe() });
};
