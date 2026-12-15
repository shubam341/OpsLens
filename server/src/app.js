const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const config = require('./config/env');
const routes = require('./routes');
const sanitize = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1); // behind Render/Vercel proxies

app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / curl / server-to-server (no Origin header) and configured clients.
      if (!origin || config.clientUrls.includes(origin)) return cb(null, true);
      return cb(new Error(`CORS: origin ${origin} is not allowed`));
    },
    credentials: true,
  })
);
if (!config.isTest) app.use(morgan(config.isProd ? 'combined' : 'dev'));
app.use(express.json({ limit: '100kb' }));
app.use(sanitize);
app.use('/api', apiLimiter, routes);

app.get('/', (req, res) => res.json({ name: 'OpsLens API', status: 'ok', docs: '/api/health' }));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
