import { api } from '../api.js';
import { icons } from '../icons.js';
import { copyText, esc, formatDate, openModal, statusBadge, toast } from '../ui.js';

export async function renderAdmin(container, ctx) {
  const { setFreeMode, navigate, config } = ctx;
  let tab = 'overview';
  let stats = null;
  let users = [];
  let codes = [];
  let orders = [];
  let userSearch = '';

  const categoryLabel = (id) =>
    (config.serviceCategories || []).find((c) => c.id === id)?.label || id;

  const loadAll = async () => {
    try {
      const [s, u, c, o] = await Promise.all([
        api('/api/admin/stats'),
        api(`/api/admin/users${userSearch ? `?q=${encodeURIComponent(userSearch)}` : ''}`),
        api('/api/admin/codes'),
        api('/api/admin/orders'),
      ]);
      stats = s;
      setFreeMode(Boolean(s.freeMode));
      users = u.users || [];
      codes = c.codes || [];
      orders = o.orders || [];
      draw();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const drawOverview = () => `
    <div class="admin-stats">
      <div class="stat-card">
        <div class="stat-val">${esc(stats?.totalUsers ?? 0)}</div>
        <div class="stat-label">إجمالي المستخدمين</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">${esc(stats?.totalPoints ?? 0)}</div>
        <div class="stat-label">مجموع النقاط</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">${esc(stats?.totalOrders ?? 0)}</div>
        <div class="stat-label">إجمالي الطلبات</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">${esc(stats?.activeOrders ?? 0)}</div>
        <div class="stat-label">طلبات نشطة الآن</div>
      </div>
    </div>

    <div class="mode-banner">
      <div>
        <div class="flex-row">
          <h3 style="font-size:1.12rem;font-weight:800">طريقة تشغيل المنصة</h3>
          <span class="pill ${stats?.freeMode ? 'pill-success' : 'pill-info'}">
            ${stats?.freeMode ? 'مجاني الآن للجميع' : 'بالنقاط الآن'}
          </span>
        </div>
        <p class="text-muted mt-1" style="font-size:0.92rem">
          تقدر تخلي الموقع مجاني بالكامل أو تشغّله بنظام النقاط وأكواد الشحن بضغطة واحدة.
        </p>
      </div>
      <button type="button" class="btn ${stats?.freeMode ? 'btn-secondary' : 'btn-primary'}" id="toggle-mode-btn">
        ${stats?.freeMode ? 'التحويل إلى نظام النقاط' : 'خلي الموقع مجاني للكل'}
      </button>
    </div>

    <div class="dash-grid mt-3">
      <div class="card">
        <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:0.85rem">ملخص الأكواد والطلبات</h3>
        <div class="preview-list" style="margin-top:0">
          <div class="preview-item"><span>أكواد شحن مفعّلة</span><strong>${esc(stats?.activeCodes ?? 0)}</strong></div>
          <div class="preview-item"><span>إجمالي مرات التفعيل</span><strong>${esc(stats?.totalRedemptions ?? 0)}</strong></div>
          <div class="preview-item"><span>طلبات مكتملة</span><strong>${esc(stats?.completedOrders ?? 0)}</strong></div>
          <div class="preview-item"><span>مستخدمون محظورون</span><strong>${esc(stats?.bannedUsers ?? 0)}</strong></div>
        </div>
      </div>
      <div class="card">
        <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:0.85rem">إجراءات سريعة</h3>
        <div class="flex-row" style="flex-direction:column;align-items:stretch;gap:0.65rem">
          <button type="button" class="btn btn-soft btn-block" data-jump="codes">${icons.ticket(17)} إنشاء كود شحن جديد</button>
          <button type="button" class="btn btn-secondary btn-block" data-jump="users">${icons.users(17)} إدارة المستخدمين والنقاط</button>
          <button type="button" class="btn btn-secondary btn-block" data-jump="orders">${icons.clipboard(17)} متابعة الطلبات وتحديث حالتها</button>
        </div>
      </div>
    </div>
  `;

  const drawUsers = () => `
    <div class="card">
      <div class="flex-row" style="justify-content:space-between;margin-bottom:1rem">
        <h3 style="font-size:1.1rem;font-weight:800">المستخدمون (${users.length})</h3>
        <form id="user-search-form" class="inline-form" style="max-width:340px;width:100%">
          <input name="q" class="input" value="${esc(userSearch)}" placeholder="ابحث بالاسم أو اسم المستخدم..." />
          <button type="submit" class="btn btn-secondary btn-sm">بحث</button>
        </form>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>الاسم</th>
              <th>اسم المستخدم</th>
              <th>النقاط</th>
              <th>الحالة</th>
              <th>الانضمام</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            ${
              users.length === 0
                ? '<tr><td colspan="6" class="text-muted" style="text-align:center;padding:2rem">مفيش نتائج مطابقة</td></tr>'
                : users
                    .map(
                      (u) => `
                      <tr>
                        <td>
                          <strong>${esc(u.name)}</strong>
                          ${u.role === 'admin' ? ' <span class="pill" style="padding:0.12rem 0.5rem;font-size:0.72rem">أدمن</span>' : ''}
                        </td>
                        <td dir="ltr" style="text-align:right">${esc(u.username)}</td>
                        <td><strong>${esc(u.points)}</strong></td>
                        <td>
                          <span class="pill ${u.isBanned ? 'pill-danger' : 'pill-success'}">
                            ${u.isBanned ? 'محظور' : 'نشط'}
                          </span>
                        </td>
                        <td>${formatDate(u.createdAt)}</td>
                        <td>
                          <div class="flex-row">
                            <button type="button" class="btn btn-soft btn-sm" data-edit-points="${u.id}">تعديل النقاط</button>
                            ${
                              u.id !== ctx.user.id
                                ? `<button type="button" class="btn ${u.isBanned ? 'btn-success' : 'btn-danger'} btn-sm" data-toggle-ban="${u.id}" data-banned="${u.isBanned ? '1' : '0'}">${u.isBanned ? 'فك الحظر' : 'حظر'}</button>`
                                : ''
                            }
                          </div>
                        </td>
                      </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  const drawCodes = () => `
    <div class="card mb-2">
      <h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.85rem">إنشاء كود شحن جديد</h3>
      <form id="create-code-form">
        <div class="form-grid-3">
          <div class="field">
            <label>عدد النقاط</label>
            <input name="points" type="number" min="1" value="5" class="input" required />
          </div>
          <div class="field">
            <label>عدد مرات الاستخدام</label>
            <input name="maxUses" type="number" min="1" value="1" class="input" required />
          </div>
          <div class="field">
            <label>صلاحية بالأيام (0 = مفتوح)</label>
            <input name="expiresDays" type="number" min="0" value="0" class="input" />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field">
            <label>كود مخصص (اختياري)</label>
            <input name="code" class="input" dir="ltr" style="text-align:right;font-family:monospace;text-transform:uppercase" placeholder="يُترك فارغًا للتوليد التلقائي" />
          </div>
          <div class="field">
            <label>ملاحظة (اختياري)</label>
            <input name="note" class="input" placeholder="مثال: باقة احترافية لأحمد" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary">إنشاء الكود</button>
      </form>
    </div>

    <div class="card">
      <h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.85rem">الأكواد الحالية (${codes.length})</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>الكود</th>
              <th>النقاط</th>
              <th>الاستخدام</th>
              <th>الصلاحية</th>
              <th>ملاحظة</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            ${
              codes.length === 0
                ? '<tr><td colspan="6" class="text-muted" style="text-align:center;padding:2rem">لسه مفيش أكواد — أنشئ أول كود من فوق</td></tr>'
                : codes
                    .map(
                      (c) => `
                      <tr>
                        <td><span class="code-chip">${esc(c.code)}</span></td>
                        <td><strong>${esc(c.points)} نقطة</strong></td>
                        <td>${esc(c.usesCount)} / ${esc(c.maxUses)}</td>
                        <td>${c.expiresAt ? formatDate(c.expiresAt) : 'مفتوح'}</td>
                        <td class="text-muted">${esc(c.note || '—')}</td>
                        <td>
                          <div class="flex-row">
                            <button type="button" class="btn btn-soft btn-sm" data-copy-code="${esc(c.code)}">${icons.copy(14)} نسخ</button>
                            <button type="button" class="btn btn-danger btn-sm" data-delete-code="${c.id}">${icons.trash(14)}</button>
                          </div>
                        </td>
                      </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  const drawOrders = () => `
    <div class="card">
      <h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.85rem">الطلبات (${orders.length})</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>المستخدم</th>
              <th>الطلب</th>
              <th>الحالة</th>
              <th>التقدم</th>
              <th>النقاط</th>
              <th>إجراء</th>
            </tr>
          </thead>
          <tbody>
            ${
              orders.length === 0
                ? '<tr><td colspan="7" class="text-muted" style="text-align:center;padding:2rem">لسه مفيش طلبات</td></tr>'
                : orders
                    .map(
                      (o) => `
                      <tr>
                        <td>#${o.id}</td>
                        <td>
                          <strong>${esc(o.userName)}</strong>
                          <div class="text-muted" style="font-size:0.78rem" dir="ltr">${esc(o.userUsername)}</div>
                        </td>
                        <td>
                          <strong>${esc(o.title)}</strong>
                          <div class="text-muted" style="font-size:0.8rem">${esc(categoryLabel(o.category))}</div>
                          ${o.details ? `<div class="text-muted" style="font-size:0.78rem;max-width:260px">${esc(o.details.slice(0, 90))}</div>` : ''}
                        </td>
                        <td>${statusBadge(o.status)}</td>
                        <td>${esc(o.progress)}%</td>
                        <td>${o.pointsSpent === 0 ? 'مجاني' : `${o.pointsSpent} نقطة`}</td>
                        <td>
                          <button type="button" class="btn btn-soft btn-sm" data-edit-order="${o.id}">تحديث</button>
                        </td>
                      </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  const draw = () => {
    const body =
      !stats
        ? '<div class="empty-state"><div class="spinner" style="margin:0 auto"></div></div>'
        : tab === 'overview'
          ? drawOverview()
          : tab === 'users'
            ? drawUsers()
            : tab === 'codes'
              ? drawCodes()
              : drawOrders();

    container.innerHTML = `
      <div class="container page-wrap">
        <div class="page-header">
          <div>
            <h1>لوحة الأدمن</h1>
            <p>إدارة المستخدمين، النقاط، أكواد الشحن، والطلبات من مكان واحد.</p>
          </div>
          <div class="flex-row">
            <button type="button" class="btn btn-secondary btn-sm" data-go-dash>رجوع للوحتي</button>
            <button type="button" class="btn btn-soft btn-sm" data-reload>${icons.refresh(15)} تحديث</button>
          </div>
        </div>

        <div class="tabs">
          <button type="button" class="tab-btn ${tab === 'overview' ? 'active' : ''}" data-tab="overview">${icons.layout(16)} نظرة عامة</button>
          <button type="button" class="tab-btn ${tab === 'users' ? 'active' : ''}" data-tab="users">${icons.users(16)} المستخدمين</button>
          <button type="button" class="tab-btn ${tab === 'codes' ? 'active' : ''}" data-tab="codes">${icons.ticket(16)} أكواد الشحن</button>
          <button type="button" class="tab-btn ${tab === 'orders' ? 'active' : ''}" data-tab="orders">${icons.clipboard(16)} الطلبات</button>
        </div>

        ${body}
      </div>
    `;

    container.querySelector('[data-go-dash]')?.addEventListener('click', () => navigate('/dashboard'));
    container.querySelector('[data-reload]')?.addEventListener('click', loadAll);
    container.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        tab = b.getAttribute('data-tab');
        draw();
      })
    );
    container.querySelectorAll('[data-jump]').forEach((b) =>
      b.addEventListener('click', () => {
        tab = b.getAttribute('data-jump');
        draw();
      })
    );

    container.querySelector('#toggle-mode-btn')?.addEventListener('click', async () => {
      try {
        const next = !stats.freeMode;
        const res = await api('/api/admin/settings', {
          method: 'PATCH',
          body: { freeMode: next },
        });
        stats.freeMode = res.freeMode;
        setFreeMode(res.freeMode);
        toast(res.freeMode ? 'الموقع بقى مجاني للكل' : 'الموقع رجع بنظام النقاط', 'success');
        draw();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    container.querySelector('#user-search-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      userSearch = new FormData(e.target).get('q').trim();
      const res = await api(`/api/admin/users${userSearch ? `?q=${encodeURIComponent(userSearch)}` : ''}`);
      users = res.users || [];
      draw();
    });

    container.querySelectorAll('[data-edit-points]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-edit-points'));
        const target = users.find((u) => u.id === id);
        if (!target) return;
        const val = await openModal({
          title: `تعديل نقاط ${target.name}`,
          description: `الرصيد الحالي: ${target.points} نقطة`,
          contentHtml: `
            <div class="field" style="margin-bottom:0">
              <label>الرصيد الجديد</label>
              <input name="points" type="number" min="0" value="${target.points}" class="input" required />
            </div>`,
          confirmText: 'حفظ',
        });
        if (!val) return;
        try {
          const res = await api(`/api/admin/users/${id}`, {
            method: 'PATCH',
            body: { points: Number(val.points) },
          });
          users = users.map((u) => (u.id === id ? res.user : u));
          stats = await api('/api/admin/stats');
          toast('تم تحديث الرصيد بنجاح', 'success');
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-toggle-ban]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-toggle-ban'));
        const currentlyBanned = btn.getAttribute('data-banned') === '1';
        const ok = await openModal({
          title: currentlyBanned ? 'فك الحظر عن المستخدم' : 'حظر المستخدم',
          description: currentlyBanned
            ? 'هل تريد إعادة تفعيل حساب هذا المستخدم؟'
            : 'سيتم تسجيل خروجه فورًا ومنعه من استخدام المنصة.',
          confirmText: currentlyBanned ? 'فك الحظر' : 'تأكيد الحظر',
          danger: !currentlyBanned,
        });
        if (!ok) return;
        try {
          const res = await api(`/api/admin/users/${id}`, {
            method: 'PATCH',
            body: { isBanned: !currentlyBanned },
          });
          users = users.map((u) => (u.id === id ? res.user : u));
          stats = await api('/api/admin/stats');
          toast(currentlyBanned ? 'تم فك الحظر' : 'تم حظر المستخدم', 'success');
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    container.querySelector('#create-code-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('/api/admin/codes', {
          method: 'POST',
          body: {
            points: Number(fd.get('points')),
            maxUses: Number(fd.get('maxUses')),
            expiresDays: Number(fd.get('expiresDays') || 0),
            code: String(fd.get('code') || '').trim(),
            note: String(fd.get('note') || '').trim(),
          },
        });
        codes = [res.code, ...codes];
        stats = await api('/api/admin/stats');
        toast(`تم إنشاء الكود ${res.code.code}`, 'success');
        draw();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    container.querySelectorAll('[data-copy-code]').forEach((btn) =>
      btn.addEventListener('click', () => copyText(btn.getAttribute('data-copy-code')))
    );

    container.querySelectorAll('[data-delete-code]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-delete-code'));
        const ok = await openModal({
          title: 'حذف كود الشحن',
          description: 'هل أنت متأكد من حذف هذا الكود نهائيًا؟',
          confirmText: 'حذف',
          danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/codes/${id}`, { method: 'DELETE' });
          codes = codes.filter((c) => c.id !== id);
          stats = await api('/api/admin/stats');
          toast('تم حذف الكود', 'success');
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('[data-edit-order]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-edit-order'));
        const target = orders.find((o) => o.id === id);
        if (!target) return;
        const val = await openModal({
          title: `تحديث الطلب #${id}`,
          description: `${target.title} — ${target.userName}`,
          contentHtml: `
            <div class="field">
              <label>الحالة</label>
              <select name="status" class="select">
                <option value="pending" ${target.status === 'pending' ? 'selected' : ''}>في الانتظار</option>
                <option value="in_progress" ${target.status === 'in_progress' ? 'selected' : ''}>جاري التنفيذ</option>
                <option value="completed" ${target.status === 'completed' ? 'selected' : ''}>مكتمل</option>
                <option value="cancelled" ${target.status === 'cancelled' ? 'selected' : ''}>ملغي (مع استرجاع النقاط)</option>
              </select>
            </div>
            <div class="field">
              <label>نسبة التقدم (0 - 100)</label>
              <input name="progress" type="number" min="0" max="100" value="${target.progress}" class="input" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label>ملاحظة للمستخدم</label>
              <textarea name="adminNote" class="textarea" placeholder="اكتب تحديث أو رابط التسليم...">${esc(target.adminNote || '')}</textarea>
            </div>`,
          confirmText: 'حفظ التحديث',
        });
        if (!val) return;
        try {
          const res = await api(`/api/admin/orders/${id}`, {
            method: 'PATCH',
            body: {
              status: val.status,
              progress: Number(val.progress),
              adminNote: val.adminNote,
            },
          });
          orders = orders.map((o) => (o.id === id ? res.order : o));
          stats = await api('/api/admin/stats');
          toast('تم تحديث حالة الطلب', 'success');
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  };

  draw();
  await loadAll();
}
