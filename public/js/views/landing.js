import { icons } from '../icons.js';
import { esc } from '../ui.js';

export function renderLanding(container, ctx) {
  const { config, user, navigate } = ctx;
  const site = config.site;
  const stats = config.stats || { totalUsers: 0, totalOrders: 0, completedOrders: 0 };

  const features = [
    {
      icon: icons.coins(22),
      tone: '',
      title: 'نظام نقاط ذكي ومرن',
      desc: 'رصيد واضح لكل مستخدم مع إمكانية التبديل بين الوضع المجاني ونظام النقاط من لوحة الأدمن بضغطة واحدة.',
    },
    {
      icon: icons.ticket(22),
      tone: 'rose',
      title: 'أكواد شحن فورية وآمنة',
      desc: 'إنشاء أكواد شحن مخصصة بعدد نقاط وعدد استخدامات وتاريخ صلاحية، وتفعيل لحظي يمنع التكرار.',
    },
    {
      icon: icons.activity(22),
      tone: 'info',
      title: 'متابعة حالة الطلبات',
      desc: 'شريط تقدّم واضح لكل طلب مع ملاحظات الإدارة، وإمكانية الإلغاء واسترجاع النقاط تلقائيًا.',
    },
    {
      icon: icons.layout(22),
      tone: 'warning',
      title: 'لوحة أدمن متكاملة',
      desc: 'إحصائيات حية، بحث في المستخدمين، تعديل الرصيد، حظر وفك حظر، وإدارة كاملة للأكواد والطلبات.',
    },
    {
      icon: icons.shield(22),
      tone: 'success',
      title: 'حماية وأمان حقيقي',
      desc: 'تشفير scrypt لكلمات السر، جلسات مؤمّنة بـ HttpOnly Cookies، وحدّ للطلبات لحماية الحسابات.',
    },
    {
      icon: icons.smartphone(22),
      tone: '',
      title: 'تصميم فاتح وسريع على الموبايل',
      desc: 'واجهة عربية RTL عصرية متجاوبة بالكامل مع الجوال والكمبيوتر وبدون أي تعقيد في التخصيص.',
    },
  ];

  const steps = [
    {
      num: '1',
      title: 'سجّل حسابك في ثوانٍ',
      desc: 'اعمل حساب جديد بالبريد أو اسم المستخدم وابدأ فورًا من لوحتك الشخصية.',
    },
    {
      num: '2',
      title: 'فعّل كود الشحن',
      desc: 'اختر الباقة المناسبة وتواصل معنا لاستلام كود الشحن وإضافة النقاط لحسابك فورًا.',
    },
    {
      num: '3',
      title: 'قدّم طلبك وتابع التنفيذ',
      desc: 'اختر الخدمة المطلوبة، اكتب التفاصيل، وتابع نسبة الإنجاز وحالة الطلب خطوة بخطوة.',
    },
  ];

  const packagesHtml = (config.packages || [])
    .map(
      (pkg) => `
      <div class="card card-hover price-card ${pkg.featured ? 'featured' : ''}">
        ${
          pkg.badge
            ? `<span class="pill ${pkg.featured ? 'pill-rose' : 'pill-success'} price-badge">${esc(pkg.badge)}</span>`
            : ''
        }
        <h3>${esc(pkg.name)}</h3>
        <p class="text-muted mt-1">${esc(pkg.description)}</p>
        <div class="price-amount">${esc(pkg.price)}</div>
        <div class="price-points">${esc(pkg.points)} نقطة • شحن فوري</div>
        <ul class="price-features">
          ${(pkg.features || [])
            .map((f) => `<li>${icons.check(17)}<span>${esc(f)}</span></li>`)
            .join('')}
        </ul>
        <a href="${esc(site.telegramUrl)}" target="_blank" rel="noopener noreferrer"
           class="btn ${pkg.featured ? 'btn-primary' : 'btn-soft'} btn-block">
          ${icons.send(16)}
          اطلب الباقة
        </a>
      </div>`
    )
    .join('');

  const faqHtml = (config.faq || [])
    .map(
      (item, idx) => `
      <div class="faq-item ${idx === 0 ? 'open' : ''}">
        <button type="button" class="faq-q" aria-expanded="${idx === 0 ? 'true' : 'false'}">
          <span>${esc(item.q)}</span>
          ${icons.chevronDown(19)}
        </button>
        <div class="faq-a">${esc(item.a)}</div>
      </div>`
    )
    .join('');

  container.innerHTML = `
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <span class="pill">
            <span class="dot"></span>
            ${config.freeMode ? 'الوضع المجاني مفعّل الآن للجميع' : 'منصة عربية متكاملة بباك إند حقيقي'}
          </span>
          <h1 class="hero-title">
            أدر خدماتك الرقمية بـ
            <span class="gradient-text">سهولة وأناقة</span>
            في مكان واحد
          </h1>
          <p class="hero-desc">
            ${esc(site.tagline)} — واجهة عربية حديثة وخفيفة، تسجيل دخول مؤمّن،
            باقات وأكواد شحن فورية، متابعة لحظية للطلبات، ولوحة أدمن جاهزة للنشر.
          </p>
          <div class="hero-cta">
            <button type="button" class="btn btn-primary btn-lg" data-nav="${user ? '/dashboard' : '/auth'}">
              ${user ? 'افتح لوحتي' : 'ابدأ الآن مجانًا'}
              ${icons.arrowLeft(18)}
            </button>
            <a href="#pricing" class="btn btn-secondary btn-lg">استعرض الباقات</a>
          </div>
          <div class="hero-trust">
            <span>${icons.check(17)} استرجاع تلقائي عند الإلغاء</span>
            <span>${icons.check(17)} تشفير كامل للبيانات</span>
            <span>${icons.check(17)} جاهزة للرفع والنشر</span>
          </div>
        </div>

        <div class="preview-card" aria-label="معاينة لوحة التحكم">
          <div class="preview-top">
            <div class="window-dots"><i></i><i></i><i></i></div>
            <span class="pill pill-success"><span class="dot"></span>النظام يعمل 24/7</span>
          </div>
          <div class="preview-balance">
            <div>
              <span class="text-muted" style="font-size:0.85rem;font-weight:700">رصيدك الحالي</span>
              <strong>15 نقطة</strong>
            </div>
            <span class="pill">جاهز للاستخدام</span>
          </div>
          <div class="preview-list">
            <div class="preview-item">
              <div style="flex:1;min-width:0">
                <div style="font-weight:700">مراجعة مشروع ويب</div>
                <div class="progress-track mt-1"><div class="progress-fill" style="width:72%"></div></div>
              </div>
              <span class="pill pill-info">72%</span>
            </div>
            <div class="preview-item">
              <div style="flex:1;min-width:0">
                <div style="font-weight:700">استشارة تقنية سريعة</div>
                <div class="text-muted" style="font-size:0.8rem">تم التنفيذ والتسليم</div>
              </div>
              <span class="pill pill-success">مكتمل</span>
            </div>
            <div class="preview-item">
              <div style="flex:1;min-width:0">
                <div style="font-weight:700">تفعيل كود شحن</div>
                <div class="code-chip" style="margin-top:0.25rem;font-size:0.78rem">NOVA-8X4K-2M9P</div>
              </div>
              <span class="pill pill-rose">+15 نقطة</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="stats-strip">
      <div class="container">
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-val">${esc(stats.totalUsers)}</div>
            <div class="stat-label">مستخدم مسجّل</div>
          </div>
          <div class="stat-card">
            <div class="stat-val">${esc(stats.totalOrders)}</div>
            <div class="stat-label">طلب تم إنشاؤه</div>
          </div>
          <div class="stat-card">
            <div class="stat-val">${esc(stats.completedOrders)}</div>
            <div class="stat-label">طلب مكتمل</div>
          </div>
          <div class="stat-card">
            <div class="stat-val">24/7</div>
            <div class="stat-label">جاهزية واستقرار</div>
          </div>
        </div>
      </div>
    </section>

    <section id="features" class="section">
      <div class="container">
        <div class="section-head">
          <span class="pill">المميزات الأساسية</span>
          <h2>كل اللي تحتاجه لإدارة منصتك بكفاءة</h2>
          <p>مبنية بالكامل لتشتغل بسلاسة سواء على جهازك أو بعد رفعها على أي استضافة سحابية.</p>
        </div>
        <div class="features-grid">
          ${features
            .map(
              (f) => `
              <div class="card card-hover feature-card">
                <div class="icon-box ${f.tone}">${f.icon}</div>
                <h3>${esc(f.title)}</h3>
                <p>${esc(f.desc)}</p>
              </div>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section id="how" class="section section-alt">
      <div class="container">
        <div class="section-head">
          <span class="pill pill-rose">خطوات بسيطة</span>
          <h2>من التسجيل للتنفيذ في 3 خطوات</h2>
          <p>تجربة واضحة وسريعة للمستخدم ولصاحب المنصة بدون أي خطوات معقدة.</p>
        </div>
        <div class="steps-grid">
          ${steps
            .map(
              (s) => `
              <div class="card step-card">
                <div class="step-num">${s.num}</div>
                <h3>${esc(s.title)}</h3>
                <p>${esc(s.desc)}</p>
              </div>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section id="pricing" class="section">
      <div class="container">
        <div class="section-head">
          <span class="pill">باقات النقاط</span>
          <h2>اختار الباقة اللي تناسب احتياجك</h2>
          <p>كل باقة بتوصلك ككود شحن تفعّله مباشرة من حسابك، وتقدر تعدّل الأسعار والباقات بسهولة.</p>
        </div>
        <div class="pricing-grid">${packagesHtml}</div>
        <p class="text-muted" style="text-align:center;margin-top:1.5rem;font-size:0.93rem">
          للشحن الفوري تواصل معنا على تليجرام:
          <a href="${esc(site.telegramUrl)}" target="_blank" rel="noopener noreferrer" class="text-primary" style="font-weight:700" dir="ltr">${esc(site.telegramHandle)}</a>
        </p>
      </div>
    </section>

    <section id="faq" class="section section-alt">
      <div class="container">
        <div class="section-head">
          <span class="pill">الأسئلة الشائعة</span>
          <h2>سؤال في بالك؟</h2>
          <p>إجابات سريعة لأكثر الأسئلة تكرارًا حول استخدام المنصة والشحن والإدارة.</p>
        </div>
        <div class="faq-list">${faqHtml}</div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="cta-banner">
          <h2>جاهز تبدأ تجربتك الآن؟</h2>
          <p>سجّل حسابك مجانًا، فعّل كود شحنك الأول، وقدّم طلبك في أقل من دقيقة.</p>
          <div class="flex-row" style="justify-content:center;gap:0.85rem">
            <button type="button" class="btn btn-white btn-lg" data-nav="${user ? '/dashboard' : '/auth'}">
              ${user ? 'الانتقال للوحتي' : 'إنشاء حساب مجاني'}
            </button>
            <a href="${esc(site.telegramUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-white btn-lg">
              تواصل مع الدعم
            </a>
          </div>
        </div>
      </div>
    </section>

    <footer class="footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="/" class="brand" data-nav="/">
              <span class="brand-mark">${icons.logo(20)}</span>
              <span>${esc(site.name)}</span>
            </a>
            <p class="text-muted mt-2" style="max-width:340px;font-size:0.92rem">${esc(site.tagline)}</p>
          </div>
          <div>
            <h4>روابط سريعة</h4>
            <div class="footer-links">
              <a href="#features">المميزات</a>
              <a href="#how">كيف تعمل</a>
              <a href="#pricing">الباقات</a>
              <a href="#faq">الأسئلة الشائعة</a>
            </div>
          </div>
          <div>
            <h4>الحساب والتواصل</h4>
            <div class="footer-links">
              <a href="/auth" data-nav="/auth">دخول / تسجيل</a>
              <a href="/dashboard" data-nav="/dashboard">لوحة المستخدم</a>
              <a href="${esc(site.telegramUrl)}" target="_blank" rel="noopener noreferrer" dir="ltr">${esc(site.telegramHandle)}</a>
              <a href="mailto:${esc(site.supportEmail)}">${esc(site.supportEmail)}</a>
            </div>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${esc(site.name)} — جميع الحقوق محفوظة.</span>
          <span>واجهة فاتحة حديثة • Node.js + SQLite</span>
        </div>
      </div>
    </footer>
  `;

  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.getAttribute('data-nav'));
    });
  });

  container.querySelectorAll('.faq-q').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  });
}
