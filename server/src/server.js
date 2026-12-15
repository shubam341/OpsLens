const app = require('./app');
const config = require('./config/env');
const { connectDB } = require('./config/db');

async function start() {
  try {
    await connectDB();
    console.log(`[db] connected to MongoDB (${config.mongoUri.replace(/\/\/[^@]*@/, '//***@')})`);
    const server = app.listen(config.port, () => {
      console.log(`[server] OpsLens API listening on port ${config.port} (${config.nodeEnv})`);
    });
    const shutdown = () => server.close(() => process.exit(0));
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (err) {
    console.error('[server] failed to start:', err.message);
    process.exit(1);
  }
}

start();
