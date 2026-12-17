// Creates backend/.env and ai-service/.env from the .env.example files and fills in random secrets.
// Existing .env files are never overwritten. Run by scripts\setup.bat (node scripts\init-env.js).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const rand = (n) => crypto.randomBytes(n).toString('hex');
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
const pick = (txt, key) => { const m = txt.match(new RegExp(`^${key}=(.+)$`, 'm')); return m && !m[1].startsWith('replace_with') ? m[1].trim() : null; };

const files = { backend: path.join(root, 'backend', '.env'), ai: path.join(root, 'ai-service', '.env') };
const sharedKey = pick(read(files.backend), 'AI_SERVICE_KEY') || pick(read(files.ai), 'AI_SERVICE_KEY') || rand(24);

function make(dir, replacements) {
  const target = path.join(root, dir, '.env');
  if (fs.existsSync(target)) { console.log(`${dir}/.env already exists - kept as is`); return; }
  let txt = fs.readFileSync(path.join(root, dir, '.env.example'), 'utf8');
  for (const [k, v] of Object.entries(replacements)) txt = txt.replace(new RegExp(`^${k}=.*$`, 'm'), `${k}=${v}`);
  fs.writeFileSync(target, txt);
  console.log(`created ${dir}/.env`);
}

make('backend', { JWT_SECRET: rand(32), AI_SERVICE_KEY: sharedKey });
make('ai-service', { AI_SERVICE_KEY: sharedKey });
