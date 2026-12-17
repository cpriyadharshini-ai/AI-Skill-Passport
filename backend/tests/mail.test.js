// Unit tests for status e-mails (fake transport: nothing is really sent).
const test = require('node:test');
const assert = require('node:assert/strict');
const { createMailer, notifyStatusChange } = require('../src/services/mailService');

const cfg = { user: 'sender@gmail.com', pass: 'abcdabcdabcdabcd', from: '', appUrl: 'http://localhost:5173' };
const fakeTransport = (fail) => { const sent = []; return { sent, factory: () => ({ sendMail: async (m) => { if (fail) throw fail; sent.push(m); } }) }; };

test('shortlisted mail: fixed template, correct recipient, link, no CR/LF in subject', async () => {
  const t = fakeTransport();
  const m = createMailer({ cfg, transportFactory: t.factory });
  const r = await m.sendStatusMail({ to: 'asha@gmail.com', name: 'Asha', jobTitle: 'Front End\r\nBcc: x@evil.com', company: 'Demo Corp', status: 'shortlisted' });
  assert.equal(r.status, 'sent');
  const mail = t.sent[0];
  assert.equal(mail.to, 'asha@gmail.com'); assert.match(mail.subject, /SHORTLISTED/); assert.ok(!/[\r\n]/.test(mail.subject));
  assert.match(mail.text, /http:\/\/localhost:5173\/jobs/); assert.match(mail.from, /sender@gmail.com/);
});

test('HTML in job title / name is escaped', async () => {
  const t = fakeTransport();
  const m = createMailer({ cfg, transportFactory: t.factory });
  await m.sendStatusMail({ to: 'a@gmail.com', name: '<script>alert(1)</script>', jobTitle: '<img src=x onerror=1>', company: 'C', status: 'rejected' });
  assert.ok(!t.sent[0].html.includes('<script>') && !t.sent[0].html.includes('<img'));
  assert.match(t.sent[0].subject, /NOT SHORTLISTED/);
});

test('no credentials => skipped; bad login and network errors => failed with clean reason, never thrown', async () => {
  const off = createMailer({ cfg: { ...cfg, user: '', pass: '' }, transportFactory: fakeTransport().factory });
  assert.equal(off.enabled, false);
  assert.equal((await off.sendStatusMail({ to: 'a@b.com', name: 'A', jobTitle: 'J', company: 'C', status: 'shortlisted' })).status, 'skipped');
  const bad = createMailer({ cfg, transportFactory: fakeTransport(Object.assign(new Error('Invalid login'), { code: 'EAUTH' })).factory });
  const r = await bad.sendStatusMail({ to: 'a@b.com', name: 'A', jobTitle: 'J', company: 'C', status: 'shortlisted' });
  assert.equal(r.status, 'failed'); assert.match(r.reason, /App Password/);
  const net = createMailer({ cfg, transportFactory: fakeTransport(Object.assign(new Error('x'), { code: 'ECONNECTION' })).factory });
  assert.equal((await net.sendStatusMail({ to: 'a@b.com', name: 'A', jobTitle: 'J', company: 'C', status: 'rejected' })).status, 'failed');
});

test('notifyStatusChange decides when to mail', async () => {
  const t = fakeTransport();
  const mailer = createMailer({ cfg, transportFactory: t.factory });
  const job = { title: 'J', company: 'C' };
  const base = { mailer, job, previousStatus: 'applied', newStatus: 'shortlisted' };
  assert.equal((await notifyStatusChange({ ...base, student: { name: 'A', email: 'a@gmail.com' } })).status, 'sent');
  assert.equal((await notifyStatusChange({ ...base, previousStatus: 'shortlisted', student: { email: 'a@gmail.com' } })).status, 'skipped', 'unchanged status');
  assert.equal((await notifyStatusChange({ ...base, newStatus: 'applied', student: { email: 'a@gmail.com' } })).status, 'skipped', 'reset to applied');
  assert.equal((await notifyStatusChange({ ...base, student: { email: 'a@gmail.com', emailNotifications: false } })).status, 'skipped', 'opted out');
  assert.equal((await notifyStatusChange({ ...base, student: { email: 'student@demo.local' } })).status, 'skipped', 'demo address');
  assert.equal((await notifyStatusChange({ ...base, student: null })).status, 'skipped');
  assert.equal(t.sent.length, 1);
  const boom = { sendStatusMail: async () => { throw new Error('boom'); } };
  assert.equal((await notifyStatusChange({ ...base, mailer: boom, student: { email: 'a@gmail.com' } })).status, 'failed');
});
