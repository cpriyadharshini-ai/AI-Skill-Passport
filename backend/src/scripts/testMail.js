// Usage (from the backend folder):  npm run test-mail -- someone@gmail.com
// Sends ONE test e-mail so you can check MAIL_USER / MAIL_APP_PASSWORD before relying on notifications.
const { env } = require('../config/env');
const mailer = require('../services/mailerInstance');

(async () => {
  const to = process.argv[2] || env.mailUser;
  if (!mailer.enabled) { console.error('Email is not set up. Add MAIL_USER and MAIL_APP_PASSWORD to backend\\.env'); process.exit(1); }
  if (!to) { console.error('Give an address: npm run test-mail -- you@gmail.com'); process.exit(1); }
  const r = await mailer.send({ to, subject: 'Test email from AI Skill Verification System', text: 'If you can read this, email notifications are working.', html: '<p>If you can read this, email notifications are working.</p>' });
  console.log(r.status === 'sent' ? `Test email sent to ${to}. Check Inbox and Spam.` : `Not sent: ${r.reason}`);
  process.exit(r.status === 'sent' ? 0 : 1);
})();
