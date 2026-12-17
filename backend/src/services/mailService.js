// Status e-mails (Gmail SMTP via nodemailer). Fixed templates only: nobody can type free text into an e-mail.
// The transport is injected, so this is unit-tested with a fake transport. Not tested against real Gmail here.
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 150);

const WORDING = {
  shortlisted: { label: 'SHORTLISTED', line: 'Good news: the recruiter has shortlisted your application.' },
  rejected: { label: 'NOT SHORTLISTED', line: 'The recruiter has not shortlisted your application this time. You can keep improving your verified skills and apply to other jobs.' },
};

function createMailer({ cfg, transportFactory }) {
  const enabled = Boolean(cfg.user && cfg.pass);
  let transport = null;
  const getTransport = () => {
    if (!transport) {
      transport = transportFactory
        ? transportFactory(cfg)
        : require('nodemailer').createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: cfg.user, pass: cfg.pass } });
    }
    return transport;
  };

  async function send({ to, subject, text, html }) {
    if (!enabled) return { status: 'skipped', reason: 'Email is not set up (MAIL_USER / MAIL_APP_PASSWORD missing in backend/.env).' };
    try {
      await getTransport().sendMail({ from: cfg.from || `AI Skill Verification System <${cfg.user}>`, to, subject: oneLine(subject), text, html });
      return { status: 'sent' };
    } catch (e) {
      const auth = e && (e.code === 'EAUTH' || /invalid login|username and password/i.test(String(e.message)));
      return { status: 'failed', reason: auth ? 'Gmail rejected the login. Check MAIL_USER and the 16-letter App Password.' : `Could not send the email (${(e && e.code) || 'error'}).` };
    }
  }

  async function sendStatusMail({ to, name, jobTitle, company, status }) {
    const w = WORDING[status];
    if (!w) return { status: 'skipped', reason: 'No email for this status.' };
    const link = `${cfg.appUrl || ''}/jobs`;
    const text = `Hello ${oneLine(name) || 'student'},\n\nYour application for "${oneLine(jobTitle)}" at ${oneLine(company)} is now: ${w.label}.\n${w.line}\n\nLog in to see your applications: ${link}\n\nYou received this because you applied through AI Skill Verification System. You can turn these emails off in Jobs > My applications.`;
    const html = `<p>Hello ${esc(oneLine(name) || 'student')},</p><p>Your application for <b>${esc(oneLine(jobTitle))}</b> at ${esc(oneLine(company))} is now: <b>${w.label}</b>.<br>${esc(w.line)}</p><p><a href="${esc(link)}">Open your applications</a></p><p style="color:#666;font-size:12px">You received this because you applied through AI Skill Verification System. You can turn these emails off in Jobs &gt; My applications.</p>`;
    return send({ to, subject: `Application update: ${jobTitle} (${w.label})`, text, html });
  }

  return { enabled, send, sendStatusMail };
}

// Decides whether to mail, then mails. Never throws: a mail problem must not block the recruiter's decision.
async function notifyStatusChange({ mailer, student, job, previousStatus, newStatus }) {
  if (previousStatus === newStatus) return { status: 'skipped', reason: 'Status did not change.' };
  if (!WORDING[newStatus]) return { status: 'skipped', reason: 'No email for this status.' };
  if (!student || !student.email) return { status: 'skipped', reason: 'Student has no email address.' };
  if (student.emailNotifications === false) return { status: 'skipped', reason: 'Student turned email notifications off.' };
  if (/@demo\.local$/i.test(student.email)) return { status: 'skipped', reason: 'Demo account address (not a real mailbox).' };
  try {
    return await mailer.sendStatusMail({ to: student.email, name: student.name, jobTitle: job.title, company: job.company, status: newStatus });
  } catch (e) {
    return { status: 'failed', reason: 'Unexpected email error.' };
  }
}

module.exports = { createMailer, notifyStatusChange, esc };
