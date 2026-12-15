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
process.env.PAYMENT_SSLCOMMERZ_ENABLED = 'false';
process.env.JOBS_SECRET = 'e2e-jobs-secret';
process.env.MANUAL_PAYMENT_WINDOW_HOURS = '24';
process.env.SWAGGER_ENABLED = 'false';
process.env.FRONTEND_URL = 'http://127.0.0.1:3055';
process.env.REDIS_URL = '';
process.env.REDIS_HOST = '127.0.0.1';
process.env.REDIS_PORT = '1';

const mongoose = require(path.join(backendRoot, 'node_modules/mongoose'));
const axios = require(path.join(backendRoot, 'node_modules/axios'));
const nodemailer = require(path.join(backendRoot, 'node_modules/nodemailer'));
const { MongoMemoryReplSet } = require(path.join(backendRoot, 'node_modules/mongodb-memory-server'));
const cloudinaryConfig = require(path.join(backendRoot, 'src/config/cloudinary'));

const sentEmails = [];
const originalAxiosPost = axios.post.bind(axios);

axios.post = async (url, body, config) => {
  if (typeof url === 'string' && url.includes('api.brevo.com')) {
    sentEmails.push({
      to: body?.to?.map((item) => item.email) || [],
      subject: body?.subject || '',
      html: body?.htmlContent || '',
      text: body?.textContent || '',
      createdAt: new Date().toISOString(),
    });
    return { data: { messageId: `e2e-brevo-${sentEmails.length}` } };
  }
  return originalAxiosPost(url, body, config);
};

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
  sendMail: async (mail) => {
    sentEmails.push({
      to: Array.isArray(mail?.to) ? mail.to : [mail?.to],
      subject: mail?.subject || '',
      html: mail?.html || '',
      text: mail?.text || '',
      createdAt: new Date().toISOString(),
    });
    return { messageId: `e2e-mock-mail-${sentEmails.length}` };
  },
});

const app = require(path.join(backendRoot, 'src/app'));
const { seedDemoData } = require(path.join(backendRoot, 'scripts/seed-demo'));
const User = require(path.join(backendRoot, 'src/modules/auth/auth.model'));
const Category = require(path.join(backendRoot, 'src/modules/category/category.model'));
const Brand = require(path.join(backendRoot, 'src/modules/brand/brand.model'));
const Product = require(path.join(backendRoot, 'src/modules/product/product.model'));
const ProductVariant = require(path.join(backendRoot, 'src/modules/variant/variant.model'));
const Cart = require(path.join(backendRoot, 'src/modules/cart/cart.model'));
const Order = require(path.join(backendRoot, 'src/modules/order/order.model'));
const Settings = require(path.join(backendRoot, 'src/modules/admin/settings.model'));
const PendingPaymentChange = require(path.join(backendRoot, 'src/modules/admin/pendingPaymentChange.model'));
const settingsService = require(path.join(backendRoot, 'src/modules/admin/settings.service'));
const emailService = require(path.join(backendRoot, 'src/services/email.service'));

// Intercept high-level email sends directly too so tests never miss a link regardless of provider env.
for (const fnName of [
  'sendPaymentSettingConfirmEmail',
  'sendPaymentSettingAlertEmail',
  'sendPaymentSubmittedEmail',
  'sendPaymentVerifiedEmail',
  'sendPaymentPartialEmail',
  'sendPaymentRejectedEmail',
]) {
  const orig = emailService[fnName];
  if (typeof orig === 'function') {
    emailService[fnName] = async (...args) => {
      sentEmails.push({
        type: fnName,
        args: args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))),
        createdAt: new Date().toISOString(),
      });
      return orig(...args);
    };
  }
}

const express = require(path.join(backendRoot, 'node_modules/express'));
const wrapperApp = express();
wrapperApp.use(express.json());

wrapperApp.get('/e2e-assets/:name', (req, res) => {
  const id = req.params.name.replace(/\.png$/i, '');
  const buf = assetBuffers.get(id) || SAMPLE_PNG;
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'no-store');
  res.send(buf);
});

wrapperApp.get('/e2e-last-emails', (_req, res) => {
  res.json({ success: true, data: sentEmails });
});

wrapperApp.post('/e2e-backdate-order', async (req, res) => {
  const { orderId } = req.body || {};
  if (!orderId) {
    res.status(400).json({ success: false, message: 'orderId required' });
    return;
  }
  await Order.updateOne(
    { _id: orderId },
    { $set: { paymentExpiresAt: new Date(Date.now() - 60 * 60 * 1000) } },
  );
  res.json({ success: true });
});

wrapperApp.post('/e2e-reset-payments', async (_req, res) => {
  await Settings.findOneAndUpdate(
    {},
    {
      $set: {
        paymentSettingsLocked: false,
        paymentSettingsLockReason: '',
        codMaxPerPhonePerDay: 50,
        codMaxPerIpPerDay: 50,
        'manualPaymentMethods.bkash': { number: '', accountType: 'Personal', instructionsEn: '', instructionsBn: '', qrImageUrl: '', qrPublicId: '', enabled: false },
        'manualPaymentMethods.nagad': { number: '', accountType: 'Personal', instructionsEn: '', instructionsBn: '', qrImageUrl: '', qrPublicId: '', enabled: false },
        'manualPaymentMethods.rocket': { number: '', accountType: 'Personal', instructionsEn: '', instructionsBn: '', qrImageUrl: '', qrPublicId: '', enabled: false },
      },
    },
  );
  await PendingPaymentChange.deleteMany({});
  await Cart.updateMany({}, { $set: { items: [], appliedCoupon: null } });
  settingsService.invalidateSettingsCache();
  res.json({ success: true });
});

wrapperApp.post('/e2e-restock-last-unit', async (_req, res) => {
  await ProductVariant.updateOne({ sku: 'BERA-LAST-01-M' }, { $set: { stock: 1 } });
  await Cart.updateMany({}, { $set: { items: [], appliedCoupon: null } });
  res.json({ success: true });
});

wrapperApp.use(app);

let replSet;
let server;

async function seedOwnerAndRaceCatalog() {
  const ownerEmail = 'berademo.owner@gmail.com';
  let owner = await User.findOne({ email: ownerEmail }).select('+password');
  if (!owner) {
    owner = new User({
      name: 'Bera Atelier Owner',
      email: ownerEmail,
      phone: '01711000099',
      bio: 'Store founder with payment setting authority.',
      role: 'admin',
      adminPermissions: { canAccessAdvancedAdmin: true, canManagePaymentSettings: true, canPermanentlyDeleteOrders: true },
      isEmailVerified: true,
    });
    owner.password = 'Owner@123456';
    await owner.save();
  }

  const category = await Category.findOne({ isDeleted: false });
  const brand = await Brand.findOne({ isDeleted: false });
  if (category && !(await Product.findOne({ slug: 'last-unit-cashmere-cardigan' }))) {
    const prod = await Product.create({
      name: 'Last-Unit Cashmere Cardigan',
      slug: 'last-unit-cashmere-cardigan',
      sku: 'BERA-LAST-01',
      description: 'Limited single-piece winter cashmere cardigan for concurrency verification.',
      category: category._id,
      brand: brand?._id || null,
      basePrice: 1850,
      status: 'active',
      isActive: true,
      images: [{ url: 'http://127.0.0.1:5055/e2e-assets/last-unit.png', publicId: 'e2e/last-unit', alt: 'Last-Unit Cashmere Cardigan', isMain: true }],
    });
    await ProductVariant.create({
      product: prod._id,
      sku: 'BERA-LAST-01-M',
      size: 'M',
      color: 'Maroon',
      price: 1850,
      regularPrice: 1850,
      stock: 1,
      lowStockThreshold: 1,
      isActive: true,
    });
  }
}

async function start() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri(), { dbName: 'bera-e2e' });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await seedDemoData();
  await seedOwnerAndRaceCatalog();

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
