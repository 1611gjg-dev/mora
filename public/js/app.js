import { api } from './api.js';
import { icons } from './icons.js';
import { esc, toast } from './ui.js';
import { renderLanding } from './views/landing.js';
import { renderAuth } from './views/auth.js';
import { renderDashboard } from './views/dashboard.js';
import { renderAdmin } from './views/admin.js';

const appRoot = document.getElementById('app');

const state = {
  config: null,
  user: null,
  freeMode: false,
  drawerOpen: false,
};

function currentPath() {
  return window.location.pathname || '/';
}

function navigate(path) {
  state.drawerOpen = false;
  if (path !== currentPath()) {
    window.history.pushState({}, '', path);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  render();
}

function setUser(user) {
  state.user = user;
}

function setFreeMode(val) {
  state.freeMode = Boolean(val);
  if (state.config) state.config.freeMode = state.freeMode;
}

async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore
  }
  state.user = null;
  toast('تم تسجيل الخروج', 'info');
  navigate('/');
}

function renderNavbar(path) {
  const site = state.config.site;
  const isLanding = path === '/';

  const links = isLanding
    ? `
      <a href="#features">المميزات</a>
      <a href="#how">كيف تعمل</a>
      <a href="#pricing">الباقات</a>
      <a href="#faq">الأسئلة</a>`
    : `<a href="/" data-nav="/">الرئيسية</a>`;

  const actions = state.user
    ? `
      ${state.user.role === 'admin' ? `<button type="button" class="btn btn-soft btn-sm" data-nav="/admin">${icons.layout(16)} الأدمن</button>` : ''}
      <button type="button" class="btn btn-secondary btn-sm" data-nav="/dashboard">لوحتي (${state.user.role === 'admin' ? '∞' : esc(state.user.points)})</button>
      <button type="button" class="btn btn-secondary btn-sm" data-logout title="تسجيل الخروج">${icons.logout(16)}</button>`
    : `
      <button type="button" class="btn btn-secondary btn-sm" data-nav="/auth">دخول</button>
      <button type="button" class="btn btn-primary btn-sm" data-nav="/auth">ابدأ الآن</button>`;

  return `
    <header class="navbar">
      <div class="container navbar-inner">
        <a href="/" class="brand" data-nav="/">
          <span class="brand-mark">${icons.logo(20)}</span>
          <span>${esc(site.name)}</span>
        </a>
        <nav class="nav-links" aria-label="التنقل الرئيسي">${links}</nav>
        <div class="nav-actions">${actions}</div>
        <button type="button" class="mobile-menu-btn" id="drawer-toggle" aria-label="القائمة">
          ${state.drawerOpen ? icons.x(20) : icons.menu(20)}
        </button>
      </div>
      <div class="mobile-drawer ${state.drawerOpen ? 'open' : ''}" id="mobile-drawer">
        ${isLanding ? '<a href="#features">المميزات</a><a href="#how">كيف تعمل</a><a href="#pricing">الباقات</a><a href="#faq">الأسئلة</a>' : '<a href="/" data-nav="/">الرئيسية</a>'}
        ${
          state.user
            ? `
              <button type="button" data-nav="/dashboard">لوحتي (${state.user.role === 'admin' ? '∞' : esc(state.user.points)} نقطة)</button>
              ${state.user.role === 'admin' ? '<button type="button" data-nav="/admin">لوحة الأدمن</button>' : ''}
              <button type="button" data-logout style="color:var(--danger)">تسجيل الخروج</button>`
            : '<button type="button" data-nav="/auth" style="color:var(--primary)">دخول / تسجيل جديد</button>'
        }
      </div>
    </header>
  `;
}

function bindNavbar() {
  appRoot.querySelector('.navbar')?.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.getAttribute('data-nav'));
    });
  });

  appRoot.querySelectorAll('[data-logout]').forEach((btn) => {
    btn.addEventListener('click', logout);
  });

  const drawer = appRoot.querySelector('#mobile-drawer');
  drawer?.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', () => {
      state.drawerOpen = false;
      drawer.classList.remove('open');
    });
  });

  appRoot.querySelector('#drawer-toggle')?.addEventListener('click', () => {
    state.drawerOpen = !state.drawerOpen;
    drawer?.classList.toggle('open', state.drawerOpen);
  });
}

async function render() {
  let path = currentPath();

  if (path === '/dashboard' && !state.user) {
    path = '/auth';
    window.history.replaceState({}, '', '/auth');
  }
  if (path === '/admin' && (!state.user || state.user.role !== 'admin')) {
    path = state.user ? '/dashboard' : '/auth';
    window.history.replaceState({}, '', path);
  }
  if (path === '/auth' && state.user) {
    path = state.user.role === 'admin' ? '/admin' : '/dashboard';
    window.history.replaceState({}, '', path);
  }

  document.title = `${state.config.site.name} — ${state.config.site.tagline}`;
  appRoot.innerHTML = `${renderNavbar(path)}<main id="view-root"></main>`;
  bindNavbar();

  const viewRoot = document.getElementById('view-root');
  const ctx = {
    config: state.config,
    user: state.user,
    freeMode: state.freeMode,
    setUser,
    setFreeMode,
    navigate,
  };

  if (path === '/auth') {
    renderAuth(viewRoot, ctx);
  } else if (path === '/dashboard') {
    await renderDashboard(viewRoot, ctx);
  } else if (path === '/admin') {
    await renderAdmin(viewRoot, ctx);
  } else {
    renderLanding(viewRoot, ctx);
  }
}

window.addEventListener('popstate', render);

async function bootstrap() {
  try {
    const [cfg, me] = await Promise.all([api('/api/config'), api('/api/auth/me')]);
    state.config = cfg;
    state.user = me.user;
    state.freeMode = Boolean(me.freeMode ?? cfg.freeMode);
    await render();
  } catch (err) {
    appRoot.innerHTML = `
      <div class="auth-wrap">
        <div class="card" style="text-align:center;max-width:420px">
          <h2 style="font-weight:800;margin-bottom:0.5rem">تعذّر الاتصال بالسيرفر</h2>
          <p class="text-muted">${esc(err.message)}</p>
          <button type="button" class="btn btn-primary mt-2" id="retry-btn">إعادة المحاولة</button>
        </div>
      </div>
    `;
    document.getElementById('retry-btn')?.addEventListener('click', bootstrap);
  }
}

bootstrap();
