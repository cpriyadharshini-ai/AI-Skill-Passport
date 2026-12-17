const { env } = require('../config/env');
const { createMailer } = require('./mailService');

const cfg = { user: env.mailUser, pass: env.mailAppPassword, from: env.mailFrom, appUrl: env.clientOrigin.split(',')[0].trim() };
module.exports = createMailer({ cfg });
