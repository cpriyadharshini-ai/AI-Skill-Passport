const { env, assertEnv } = require('./config/env');
const { connectDb } = require('./config/db');
const { createApp } = require('./app');

(async () => {
  try {
    assertEnv();
    await connectDb();
    createApp().listen(env.port, () => console.log(`API running on http://localhost:${env.port}/api  (health: /api/health)`));
  } catch (e) {
    console.error('Startup failed:', e.message);
    if (/ECONNREFUSED|ServerSelection/i.test(e.message)) console.error('MongoDB is not running. Start the MongoDB service (see README > MongoDB).');
    process.exit(1);
  }
})();
