'use strict';

const path = require('node:path');
const { Writable } = require('node:stream');
const backendRoot = path.resolve(__dirname, '../../BERA-BACKEND');

// Force isolated in-memory test environment BEFORE requiring any backend modules.
process.env.NODE_ENV = 'test';
process.env.PORT = '5055';
process.env.MONGODB_URI = 'mongodb://127.0.0.1/bera-e2e-placeholder';
process.env.JWT_ACCESS_SECRET = 'e2e-test-access-secret-0123456789abcd';
process.env.JWT_REFRESH_SECRET = 'e2e-test-refresh-secret-0123456789abcd';
process.env.CLOUDINARY_CLOUD_NAME = 'e2e-cloud';
process.env.CLOUDINARY_API_KEY = 'e2e-key';
process.env.CLOUDINARY_API_SECRET = 'e2e-secret';
process.env.SMTP_USER = 'e2e@example.test';
process.env.SMTP_PASS = 'e2e-app-password';
process.env.SSLCOMMERZ_STORE_ID = 'e2e-store';
process.env.SSLCOMMERZ_STORE_PASS = 'e2e-pass';
process.env.SSLCOMMERZ_IS_LIVE = 'false';
process.env.SWAGGER_ENABLED = 'false';
process.env.FRONTEND_URL = 'http://127.0.0.1:3055';
process.env.REDIS_URL = '';
process.env.REDIS_HOST = '127.0.0.1';
process.env.REDIS_PORT = '1';

const mongoose = require(path.join(backendRoot, 'node_modules/mongoose'));
const nodemailer = require(path.join(backendRoot, 'node_modules/nodemailer'));
const { MongoMemoryReplSet } = require(path.join(backendRoot, 'node_modules/mongodb-memory-server'));
const cloudinaryConfig = require(path.join(backendRoot, 'src/config/cloudinary'));

// 1x1 maroon PNG bytes so uploaded images load cleanly in browser without external calls
const SAMPLE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

let assetCounter = 0;
const assetBuffers = new Map();

cloudinaryConfig.cloudinary.uploader.upload_stream = (options, cb) => {
  const chunks = [];
  const id = `e2e-${++assetCounter}`;
  return new Writable({
    write(chunk, _enc, next) {
      chunks.push(chunk);
      next();
    },
    final(next) {
      const buf = Buffer.concat(chunks);
      assetBuffers.set(id, buf.length ? buf : SAMPLE_PNG);
      cb(null, {
        secure_url: `http://127.0.0.1:5055/e2e-assets/${id}.png`,
        public_id: `${options.folder || 'bera'}/${id}`,
      });
      next();
    },
  });
};

cloudinaryConfig.cloudinary.uploader.destroy = async () => ({ result: 'ok' });

nodemailer.createTransport = () => ({
  verify: async () => true,
  sendMail: async () => ({ messageId: 'e2e-mock-mail' }),
});

const app = require(path.join(backendRoot, 'src/app'));
const { seedDemoData } = require(path.join(backendRoot, 'scripts/seed-demo'));

// Expose uploaded test assets directly on the isolated E2E backend before 404 fallback
const express = require(path.join(backendRoot, 'node_modules/express'));
const wrapperApp = express();
wrapperApp.get('/e2e-assets/:name', (req, res) => {
  const id = req.params.name.replace(/\.png$/i, '');
  const buf = assetBuffers.get(id) || SAMPLE_PNG;
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'no-store');
  res.send(buf);
});
wrapperApp.use(app);

let replSet;
let server;

async function start() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri(), { dbName: 'bera-e2e' });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await seedDemoData();

  server = wrapperApp.listen(5055, '127.0.0.1', () => {
    console.log('[E2E-BACKEND] Ready on http://127.0.0.1:5055');
  });
}

async function shutdown() {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start().catch((err) => {
  console.error('[E2E-BACKEND] Startup failed:', err);
  process.exit(1);
});
