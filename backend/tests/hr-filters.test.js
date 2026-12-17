// HR candidate filters, tested with a fake database (no MongoDB needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');

const job = { _id: 'J1', title: 'Front End Developer', requiredSkills: ['HTML', 'CSS', 'JavaScript', 'React'] };
const mk = (id, name, verified, supported = []) => ({
  student: { id, name }, summary: { verified, developing: [], weak: [], supported, unverified: [] },
  skills: [...verified.map((skill) => ({ skill, status: 'verified' })), ...supported.map((skill) => ({ skill, status: 'supported' }))],
  resume: { atsScore: 70 }, github: { stats: { activityLevel: 'active' }, ownershipVerified: false }, certificates: [],
});
const passports = {
  A: mk('A', 'Asha', ['HTML', 'CSS', 'JavaScript', 'React']),
  B: mk('B', 'Bala', ['HTML', 'CSS']),
  C: mk('C', 'Charu', ['React'], ['HTML']),
  D: mk('D', 'Devi', ['HTML', 'CSS', 'JavaScript']),
};
const chain = (val) => { const o = { limit: () => o, select: () => o, lean: async () => val }; return o; };
const orig = Module._load;
Module._load = function (req) {
  if (/models\/Job$/.test(req)) return { findOne: () => ({ lean: async () => job }) };
  if (/models\/User$/.test(req)) return { find: () => chain([{ _id: 'D' }, { _id: 'A' }]) };
  if (/models\/Application$/.test(req)) return { find: () => chain([{ _id: 'a1', student: 'A', status: 'applied' }, { _id: 'a2', student: 'B', status: 'applied' }, { _id: 'a3', student: 'C', status: 'shortlisted' }]) };
  if (/services\/passportService$/.test(req)) return { loadPassport: async (id) => passports[id], canView: async () => true };
  return orig.apply(this, arguments);
};
const hr = require('../src/controllers/hrController');
const run = async (query) => {
  let out;
  await hr.candidates({ params: { jobId: 'a'.repeat(24) }, user: { _id: 'HR' }, query }, { json: (x) => { out = x; } });
  return out;
};
const names = (o) => o.candidates.map((c) => c.name);

test('no filters: all applicants, best verified match first, counts reported', async () => {
  const o = await run({});
  assert.deepEqual(names(o), ['Asha', 'Bala', 'Charu']);
  assert.deepEqual(o.counts, { beforeFilters: 3, shown: 3 });
});

test('min verified match filters by percentage (verified only, not "supported")', async () => {
  assert.deepEqual(names(await run({ minMatch: '60' })), ['Asha']);
  assert.deepEqual(names(await run({ minMatch: '50' })), ['Asha', 'Bala']);
  const none = await run({ minMatch: '101' });  // capped at 100
  assert.deepEqual(names(none), ['Asha']);
  const o = await run({ minMatch: '100', skill: 'CSS', includeShared: 'true' });
  assert.deepEqual(names(o), ['Asha']);
  assert.equal(o.counts.beforeFilters, 4); assert.equal(o.counts.shown, 1);
});

test('must-have verified skill filter', async () => {
  assert.deepEqual(names(await run({ skill: 'React' })), ['Asha', 'Charu']);
  assert.deepEqual(names(await run({ skill: 'JavaScript' })), ['Asha']);
  assert.deepEqual(names(await run({ skill: 'HTML' })), ['Asha', 'Bala'], 'supported-only HTML (Charu) does not count as verified');
  assert.deepEqual(names(await run({ skill: 'Java' })), []);
});

test('include shared adds students who did not apply, not duplicates', async () => {
  const o = await run({ includeShared: 'true' });
  assert.deepEqual(names(o), ['Asha', 'Devi', 'Bala', 'Charu']);
  assert.equal(o.candidates.find((c) => c.name === 'Devi').source, 'shared');
  assert.equal(o.candidates.filter((c) => c.name === 'Asha').length, 1);
});

test('garbage minMatch is treated as 0', async () => {
  assert.equal((await run({ minMatch: 'abc' })).candidates.length, 3);
});
