import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// قراءة ملف .env تلقائيًا إن وجد (بدون مكتبات خارجية)
function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const isVercel = Boolean(process.env.VERCEL);

export const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isVercel,
  trustProxy: isVercel || process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true',
  dbPath: process.env.DB_PATH
    ? path.resolve(process.cwd(), process.env.DB_PATH)
    : isVercel
      ? path.join(os.tmpdir(), 'platform.db')
      : path.resolve(process.cwd(), './data/platform.db'),
  sessionDays: Math.max(1, Number(process.env.SESSION_DAYS) || 7),
  corsOrigin: (process.env.CORS_ORIGIN || '').trim(),
  admin: {
    name: (process.env.ADMIN_NAME || 'مدير المنصة').trim(),
    username: (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase(),
    password: (process.env.ADMIN_PASSWORD || '').trim(),
  },
  site: {
    name: process.env.SITE_NAME || 'نوفا الرقمية',
    tagline: process.env.SITE_TAGLINE || 'منصة خدمات رقمية بنظام النقاط وأكواد الشحن',
    telegramHandle: process.env.TELEGRAM_HANDLE || '@your_handle',
    telegramUrl: process.env.TELEGRAM_URL || 'https://t.me/your_handle',
    supportEmail: process.env.SUPPORT_EMAIL || 'support@example.com',
  },
  // تصنيفات الخدمات داخل لوحة المستخدم (عدّلها بحرية لتناسب مشروعك)
  serviceCategories: [
    { id: 'consultation', label: 'استشارة تقنية', cost: 1, description: 'جلسة أو رد مفصل لحل مشكلتك التقنية' },
    { id: 'code_review', label: 'مراجعة كود ومشروع', cost: 1, description: 'مراجعة شاملة للكود مع توصيات تحسين' },
    { id: 'ui_design', label: 'تصميم واجهة أو صفحة', cost: 2, description: 'تصميم صفحة ويب عصرية ومتجاوبة' },
    { id: 'custom_support', label: 'دعم فني وتخصيص', cost: 1, description: 'تعديل أو إعداد ميزة خاصة بمشروعك' },
  ],
  // باقات النقاط المعروضة في الصفحة الرئيسية
  packages: [
    {
      id: 'starter',
      name: 'الباقة الأساسية',
      points: 5,
      price: '49 ج.م',
      badge: '',
      featured: false,
      description: 'مناسبة للبداية وتجربة خدمات المنصة بسرعة.',
      features: [
        '5 نقاط جاهزة للاستخدام الفوري',
        'كود شحن يُفعّل من حسابك خلال ثوانٍ',
        'متابعة حالة الطلبات لحظة بلحظة',
        'استرجاع تلقائي للنقطة عند الإلغاء',
      ],
    },
    {
      id: 'pro',
      name: 'الباقة الاحترافية',
      points: 15,
      price: '129 ج.م',
      badge: 'الأكثر طلبًا',
      featured: true,
      description: 'أفضل قيمة للاستخدام المستمر والمشاريع المتعددة.',
      features: [
        '15 نقطة بسعر أوفر للنقطة الواحدة',
        'أولوية في معالجة الطلبات الجديدة',
        'دعم فني مباشر عبر تليجرام',
        'صلاحية النقاط مفتوحة بدون انتهاء',
      ],
    },
    {
      id: 'team',
      name: 'باقة الفرق والأعمال',
      points: 40,
      price: '299 ج.م',
      badge: 'أفضل توفير',
      featured: false,
      description: 'مصممة للفرق وأصحاب المشاريع ذات الطلبات الكثيرة.',
      features: [
        '40 نقطة مع أعلى نسبة خصم',
        'كود شحن واحد أو أكواد موزّعة حسب طلبك',
        'تقارير وملخصات دورية للطلبات',
        'قنوات تواصل مباشرة مع الإدارة',
      ],
    },
  ],
  // الأسئلة الشائعة المعروضة في الصفحة الرئيسية
  faq: [
    {
      q: 'إزاي نظام النقاط بيشتغل داخل المنصة؟',
      a: 'كل خدمة أو طلب بيكون له تكلفة محددة بالنقاط (نقطة أو نقطتين حسب الخدمة). لما تبعت طلب جديد بيتخصم الرصيد تلقائيًا، ولو الأدمن فعّل «الوضع المجاني» تقدر تقدّم طلبات بدون خصم أي نقاط.',
    },
    {
      q: 'إزاي أشحن رصيدي وأفعّل كود الشحن؟',
      a: 'اختار الباقة المناسبة وتواصل مع الدعم على تليجرام عشان تستلم كود شحن خاص بك. بعد تسجيل الدخول افتح لوحتك، اكتب الكود في خانة «تفعيل كود شحن»، والنقاط بتتضاف لرصيدك فورًا.',
    },
    {
      q: 'أقدر ألغي الطلب وأسترجع النقاط؟',
      a: 'أيوه، طالما الطلب لسه «في الانتظار» أو «جاري التنفيذ» تقدر تضغط على زر «إلغاء الطلب» من لوحتك، والنقاط بترجع لرصيدك فورًا وبشكل تلقائي.',
    },
    {
      q: 'هل بيانات حسابي وطلباتي محمية؟',
      a: 'أكيد. كلمات السر بتتحفظ بتشفير scrypt مع Salt عشوائي لكل مستخدم، والجلسات مؤمّنة بـ HttpOnly Cookies وقاعدة بيانات معزولة بدون تخزين أي بيانات حساسة غير لازمة.',
    },
    {
      q: 'إزاي أقدر أعدّل اسم الموقع والباقات والأسئلة؟',
      a: 'كل إعدادات البراند والباقات والخدمات والأسئلة موجودة في ملف واحد سهل التعديل (src/config.js) وملف .env، فتقدر تخصّص المنصة بالكامل وتنشرها على استضافة زي Render أو Railway خلال دقائق.',
    },
  ],
};
