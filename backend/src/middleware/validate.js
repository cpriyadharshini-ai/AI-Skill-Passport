const { HttpError } = require('../services/httpError');

// Strict on purpose: the address is later used as an e-mail recipient, so characters such as ( ) " < > , ; are refused.
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

function str(v, { field, min = 1, max = 200, required = true } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new HttpError(400, `${field} is required.`);
    return undefined;
  }
  if (typeof v !== 'string') throw new HttpError(400, `${field} must be text.`);
  const t = v.trim();
  if (t.length < min || t.length > max) throw new HttpError(400, `${field} must be ${min}-${max} characters.`);
  return t;
}

function email(v) {
  const t = str(v, { field: 'Email', max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(t)) throw new HttpError(400, 'Enter a valid email address.');
  return t;
}

function password(v) {
  const t = str(v, { field: 'Password', min: 8, max: 100 });
  if (!/[A-Za-z]/.test(t) || !/\d/.test(t)) throw new HttpError(400, 'Password needs at least 8 characters with letters and numbers.');
  return t;
}

function stringArray(v, { field, max = 30, itemMax = 60 } = {}) {
  if (!Array.isArray(v)) throw new HttpError(400, `${field} must be a list.`);
  if (v.length > max) throw new HttpError(400, `${field} has too many items.`);
  return [...new Set(v.map((x) => str(x, { field: `${field} item`, max: itemMax })))];
}

function objectId(v, field = 'id') {
  if (typeof v !== 'string' || !/^[a-f\d]{24}$/i.test(v)) throw new HttpError(400, `Invalid ${field}.`);
  return v;
}

module.exports = { str, email, password, stringArray, objectId };
