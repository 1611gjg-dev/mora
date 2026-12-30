import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { config } from './config.js';
import { bootstrapAdmin, purgeExpiredSessions } from './db.js';
import { attachUser } from './auth.js';
import { publicRouter } from './routes/public.js';
import { authRouter } from './routes/auth.js';
import { userRouter } from './routes/user.js';
import { adminRouter } from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '..', 'public');

// إنشاء حساب الأدمن عند أول تشغيل وتنظيف الجلسات المنتهية
purgeExpiredSessions();
const createdAdmin = bootstrapAdmin();

const app = express();

if (config.trustProxy) {
  app.set('trust proxy', 1);
}

app.disable('x-powered-by');

// ترويسات أمان أساسية
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  next();
});

// دعم CORS اختياري فقط لو تم تحديده في .env
if (config.corsOrigin) {
  const allowed = config.corsOrigin.split(',').map((s) => s.trim()).filter(Boolean);
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowed.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
}

app.use(express.json({ limit: '100kb' }));
app.use(attachUser);

// مسارات الـ API
app.use('/api', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api', userRouter);
app.use('/api/admin', adminRouter);

// أي مسار API غير معروف
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'المسار غير موجود' });
});

// الملفات الثابتة للواجهة
app.use(express.static(publicDir, { maxAge: config.isProd ? '1h' : 0 }));

// توجيه SPA لباقي المسارات
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// معالج أخطاء موحّد
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'صيغة البيانات المرسلة غير صالحة' });
  }
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'حدث خطأ داخلي في السيرفر' });
});

// تشغيل السيرفر محليًا / على Docker / Render (أما على Vercel فيتم تصدير app كـ Serverless Function)
if (!config.isVercel) {
  // تنظيف دوري للجلسات المنتهية كل ساعة
  setInterval(purgeExpiredSessions, 3600_000).unref?.();

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`\n🚀 ${config.site.name} تعمل الآن على: http://localhost:${config.port}`);
    console.log(`📦 قاعدة البيانات: ${config.dbPath}`);
    if (createdAdmin) {
      console.log('\n================================================');
      console.log('👑 تم إنشاء حساب الأدمن لأول مرة:');
      console.log(`   اسم المستخدم: ${createdAdmin.username}`);
      if (createdAdmin.generated) {
        console.log(`   كلمة السر (تم توليدها تلقائيًا): ${createdAdmin.password}`);
        console.log('   ⚠️ احتفظ بها الآن أو اضبط ADMIN_PASSWORD في ملف .env');
      } else {
        console.log('   كلمة السر: من المتغير ADMIN_PASSWORD');
      }
      console.log('================================================\n');
    }
  });
} else if (createdAdmin) {
  console.log(`[Vercel] تم إنشاء حساب الأدمن: ${createdAdmin.username}`);
  if (createdAdmin.generated) {
    console.log('⚠️ اضبط ADMIN_PASSWORD في Environment Variables على Vercel للدخول كأدمن.');
  }
}

export default app;
