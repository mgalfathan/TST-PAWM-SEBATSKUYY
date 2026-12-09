const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const db = require('./db');
const { HttpError } = require('./errors');
const { apiKeyGate, adminRouter } = require('./apiKeys');
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const swaggerUi = require('swagger-ui-express');
const { renderLanding } = require('./landing');

const openapiText = fs.readFileSync(path.join(__dirname, '..', 'openapi.yaml'), 'utf8');
const openapiDoc = YAML.parse(openapiText);

const app = express();
app.set('trust proxy', true); // di belakang nginx + cloudflared
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '50kb' }));

// Log request singkat
app.use((req, res, next) => {
  const t = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - t}ms`));
  next();
});

// Halaman depan untuk browser. /api tetap mengembalikan info layanan dalam JSON.
app.get('/', (_req, res) => {
  res.type('html').send(renderLanding());
});

app.get('/api', (_req, res) => {
  res.json({
    service: 'ParkirIn core-service',
    version: '1.0.0',
    status: 'online',
    docs: '/api/docs (Swagger), /api/openapi.yaml',
    repo: 'https://github.com/mgalfathan/TST-PAWM-SEBATSKUYY',
    auth: 'Pengguna: POST /api/auth/login lalu header Authorization: Bearer <token>. Kelompok lain: header X-API-Key (opsional di /api/public, batas lebih longgar)',
    demoAccount: { email: 'driver@parkirin.id', password: 'parkirin123' },
    endpoints: {
      health: 'GET /api/health',
      publicAvailability: 'GET /api/public/availability (tanpa login)',
      login: 'POST /api/auth/login',
      register: 'POST /api/auth/register',
      zones: 'GET /api/zones',
      zoneDetail: 'GET /api/zones/:zoneId',
      reservations: 'POST /api/reservations, GET /api/reservations/me',
      sessions: 'POST /api/sessions, POST /api/sessions/:id/end, POST /api/sessions/:id/pay',
      enforcement: 'GET /api/enforcement/violations (officer/admin)',
    },
  });
});

app.get('/api/health', (_req, res) => {
  const state = db.load();
  res.json({ status: 'ok', uptimeSec: Math.round(process.uptime()), zones: state.zones.length, time: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/auth'));
app.get('/api/openapi.yaml', (_req, res) => res.type('text/yaml').send(openapiText));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiDoc, { customSiteTitle: 'ParkirIn API Docs' }));
app.use('/api/public', apiKeyGate, require('./routes/public'));
app.use('/api/admin', adminRouter);
app.use('/api', require('./routes/zones'));
app.use('/api/enforcement', require('./routes/enforcement'));
app.use('/api', require('./routes/parking'));

app.use((req, _res, next) => next(new HttpError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} tidak ada.`)));

// Format error seragam: { error: { code, message, details } }
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') err = new HttpError(400, 'BAD_JSON', 'Body bukan JSON yang valid.');
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: { code: err.code || 'INTERNAL_ERROR', message: status >= 500 ? 'Terjadi kesalahan di server.' : err.message, details: err.details },
  });
});

if (require.main === module) {
  db.load();
  if (config.simulateSensors) require('./simulator').start(config.simulateEveryMinutes);
  app.listen(config.port, () => console.log(`ParkirIn core-service jalan di port ${config.port}`));
}

module.exports = app;
