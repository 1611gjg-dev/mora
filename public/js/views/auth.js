import { api } from '../api.js';
import { icons } from '../icons.js';
import { esc, toast } from '../ui.js';

export function renderAuth(container, ctx) {
  const { setUser, setFreeMode, navigate, config } = ctx;
  let mode = 'login';

  const draw = (errorMsg = '') => {
    container.innerHTML = `
      <div class="auth-wrap">
        <div class="card auth-card">
          <div style="text-align:center">
            <div class="brand-mark" style="margin:0 auto 0.9rem;width:46px;height:46px">${icons.logo(24)}</div>
            <h1 style="font-size:1.45rem;font-weight:900">
              ${mode === 'login' ? 'أهلاً بيك من جديد' : 'اعمل حساب جديد'}
            </h1>
            <p class="text-muted mt-1" style="font-size:0.93rem">
              ${mode === 'login' ? `ادخل على حسابك في ${esc(config.site.name)}` : 'دقيقة واحدة وتبدأ استخدام المنصة فورًا'}
            </p>
          </div>

          <div class="auth-tabs" role="tablist">
            <button type="button" class="auth-tab ${mode === 'login' ? 'active' : ''}" data-mode="login">تسجيل الدخول</button>
            <button type="button" class="auth-tab ${mode === 'register' ? 'active' : ''}" data-mode="register">حساب جديد</button>
          </div>

          ${errorMsg ? `<div class="alert alert-error">${esc(errorMsg)}</div>` : ''}

          <form id="auth-form" novalidate>
            ${
              mode === 'register'
                ? `
                <div class="field">
                  <label for="f-name">الاسم الكامل</label>
                  <input id="f-name" name="name" class="input" placeholder="مثال: أحمد محمد" required />
                </div>`
                : ''
            }
            <div class="field">
              <label for="f-username">البريد الإلكتروني أو اسم المستخدم</label>
              <input id="f-username" name="username" class="input" dir="ltr" style="text-align:right" placeholder="ahmed@example.com أو ahmed" autocomplete="username" required />
            </div>
            <div class="field">
              <label for="f-password">كلمة السر</label>
              <input id="f-password" name="password" type="password" class="input" placeholder="8 حروف على الأقل" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required />
            </div>
            ${
              mode === 'register'
                ? `
                <div class="field">
                  <label for="f-confirm">تأكيد كلمة السر</label>
                  <input id="f-confirm" name="confirm" type="password" class="input" placeholder="أعد كتابة كلمة السر" autocomplete="new-password" required />
                </div>`
                : ''
            }
            <button type="submit" class="btn btn-primary btn-block btn-lg mt-1" id="auth-submit">
              ${mode === 'login' ? 'دخول للوحة التحكم' : 'إنشاء الحساب'}
            </button>
          </form>

          <div style="text-align:center;margin-top:1.15rem">
            <a href="/" class="text-muted" style="font-size:0.88rem;font-weight:600" data-back>رجوع للصفحة الرئيسية</a>
          </div>
        </div>
      </div>
    `;

    container.querySelector('[data-back]').addEventListener('click', (e) => {
      e.preventDefault();
      navigate('/');
    });

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.getAttribute('data-mode');
        draw('');
      });
    });

    const form = container.querySelector('#auth-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = container.querySelector('#auth-submit');
      const fd = new FormData(form);
      const name = String(fd.get('name') || '').trim();
      const username = String(fd.get('username') || '').trim();
      const password = String(fd.get('password') || '');
      const confirm = String(fd.get('confirm') || '');

      if (!username || !password) return draw('اكتب اسم المستخدم وكلمة السر');
      if (mode === 'register') {
        if (name.length < 2) return draw('اكتب اسمك الكامل');
        if (password.length < 8) return draw('كلمة السر لازم تكون 8 حروف على الأقل');
        if (password !== confirm) return draw('كلمتي السر مش متطابقتين');
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'جاري المعالجة...';
      try {
        const res = await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', {
          method: 'POST',
          body: mode === 'login' ? { username, password } : { name, username, password },
        });
        setUser(res.user);
        setFreeMode(res.freeMode);
        toast(mode === 'login' ? `أهلاً بيك يا ${res.user.name}` : 'تم إنشاء حسابك بنجاح!', 'success');
        navigate(res.user.role === 'admin' ? '/admin' : '/dashboard');
      } catch (err) {
        draw(err.message);
      } finally {
        if (submitBtn.isConnected) {
          submitBtn.disabled = false;
          submitBtn.textContent = mode === 'login' ? 'دخول للوحة التحكم' : 'إنشاء الحساب';
        }
      }
    });
  };

  draw();
}
