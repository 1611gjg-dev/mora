import { api } from '../api.js';
import { icons } from '../icons.js';
import { esc, formatDate, openModal, statusBadge, toast } from '../ui.js';

export async function renderDashboard(container, ctx) {
  const { user, setUser, freeMode, setFreeMode, config, navigate } = ctx;
  const categories = config.serviceCategories || [];
  let orders = [];
  let loading = true;

  const categoryLabel = (id) => categories.find((c) => c.id === id)?.label || id;

  const loadOrders = async () => {
    try {
      const res = await api('/api/orders');
      orders = res.orders || [];
      if (typeof res.freeMode === 'boolean') setFreeMode(res.freeMode);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      loading = false;
      draw();
    }
  };

  const draw = () => {
    const isAdmin = ctx.user.role === 'admin';
    const isFree = ctx.freeMode || isAdmin;

    const ordersHtml = loading
      ? `<div class="empty-state"><div class="spinner" style="margin:0 auto"></div></div>`
      : orders.length === 0
        ? `
          <div class="empty-state">
            ${icons.inbox(38)}
            <p>لسه مفيش طلبات — ابدأ أول طلب لك من النموذج المجاور.</p>
          </div>`
        : `<div class="order-list">
            ${orders
              .map(
                (o) => `
                <div class="order-card">
                  <div class="order-head">
                    <div>
                      <div class="order-title">${esc(o.title)}</div>
                      <div class="text-muted" style="font-size:0.83rem">${esc(categoryLabel(o.category))} • #${o.id}</div>
                    </div>
                    ${statusBadge(o.status)}
                  </div>
                  ${o.details ? `<p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:0.6rem">${esc(o.details)}</p>` : ''}
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${o.status === 'cancelled' ? 0 : o.progress}%"></div>
                  </div>
                  ${o.adminNote ? `<div class="alert alert-success mt-2" style="margin-bottom:0.4rem;padding:0.6rem 0.85rem;font-size:0.85rem">رد الإدارة: ${esc(o.adminNote)}</div>` : ''}
                  <div class="order-meta" style="justify-content:space-between;align-items:center">
                    <div class="flex-row" style="gap:0.7rem">
                      <span>${formatDate(o.createdAt)}</span>
                      <span>${o.pointsSpent === 0 ? 'مجاني' : `${o.pointsSpent} نقطة`}</span>
                      ${o.refunded ? '<span class="pill pill-success" style="padding:0.15rem 0.55rem;font-size:0.74rem">تم الاسترجاع</span>' : ''}
                    </div>
                    ${
                      o.status === 'pending' || o.status === 'in_progress'
                        ? `<button type="button" class="btn btn-danger btn-sm" data-cancel-order="${o.id}">إلغاء الطلب</button>`
                        : ''
                    }
                  </div>
                </div>`
              )
              .join('')}
          </div>`;

    container.innerHTML = `
      <div class="container page-wrap">
        <div class="page-header">
          <div>
            <h1>أهلاً، ${esc(ctx.user.name)}</h1>
            <p>أدر رصيدك، فعّل أكواد الشحن، وتابع كل طلباتك في مكان واحد.</p>
          </div>
          <div class="flex-row">
            ${isAdmin ? `<button type="button" class="btn btn-soft btn-sm" data-go-admin>${icons.layout(16)} لوحة الأدمن</button>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" data-refresh>${icons.refresh(15)} تحديث</button>
          </div>
        </div>

        ${
          ctx.user.isBanned
            ? `<div class="alert alert-error">حسابك محظور حاليًا — تواصل مع الإدارة على <span dir="ltr">${esc(config.site.telegramHandle)}</span>.</div>`
            : ''
        }

        <div class="balance-banner">
          <div>
            <div style="opacity:0.88;font-size:0.9rem;font-weight:700">رصيد النقاط المتاح</div>
            <div class="balance-num">${isAdmin ? '∞ غير محدود' : `${esc(ctx.user.points)} نقطة`}</div>
            <div style="opacity:0.88;font-size:0.86rem;margin-top:0.2rem">
              ${
                isAdmin
                  ? 'حساب إدارة — تقديم طلبات مجاني'
                  : ctx.freeMode
                    ? 'الوضع المجاني مفعّل الآن — بدون خصم نقاط'
                    : 'تُسترجع النقاط تلقائيًا عند إلغاء أي طلب قيد الانتظار'
              }
            </div>
          </div>
          <a href="${esc(config.site.telegramUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
            ${icons.send(16)}
            اطلب كود شحن
          </a>
        </div>

        <div class="dash-grid">
          <div style="display:flex;flex-direction:column;gap:1.25rem">
            <div class="card">
              <h2 style="font-size:1.15rem;font-weight:800;margin-bottom:0.3rem">فعّل كود شحن</h2>
              <p class="text-muted mb-2" style="font-size:0.9rem">أدخل الكود لإضافة النقاط لرصيدك فورًا.</p>
              <form id="redeem-form" class="inline-form">
                <input name="code" class="input" dir="ltr" style="text-align:center;font-family:monospace;text-transform:uppercase" placeholder="NOVA-XXXX-XXXX" required />
                <button type="submit" class="btn btn-primary" id="redeem-btn">تفعيل</button>
              </form>
            </div>

            <div class="card">
              <h2 style="font-size:1.15rem;font-weight:800;margin-bottom:0.3rem">تقديم طلب جديد</h2>
              <p class="text-muted mb-2" style="font-size:0.9rem">اختر الخدمة واكتب تفاصيل طلبك وسنتابعه فورًا.</p>
              <form id="order-form">
                <div class="field">
                  <label for="o-cat">نوع الخدمة</label>
                  <select id="o-cat" name="category" class="select">
                    ${categories
                      .map(
                        (c) => `<option value="${esc(c.id)}">${esc(c.label)} (${isFree ? 'مجاني' : `${c.cost} نقطة`})</option>`
                      )
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="o-title">عنوان الطلب</label>
                  <input id="o-title" name="title" class="input" placeholder="مثال: مراجعة واجهة صفحة رئيسية" required />
                </div>
                <div class="field">
                  <label for="o-details">التفاصيل</label>
                  <textarea id="o-details" name="details" class="textarea" placeholder="اشرح باختصار المطلوب أو الروابط ذات الصلة..."></textarea>
                </div>
                <div class="field">
                  <label for="o-contact">وسيلة تواصل (اختياري)</label>
                  <input id="o-contact" name="contact" class="input" placeholder="تليجرام أو رقم واتساب" />
                </div>
                <button type="submit" class="btn btn-primary btn-block btn-lg" id="order-btn">
                  ${icons.send(17)}
                  إرسال الطلب
                </button>
              </form>
            </div>
          </div>

          <div class="card">
            <div class="flex-row" style="justify-content:space-between;margin-bottom:1rem">
              <h2 style="font-size:1.15rem;font-weight:800">طلباتي الأخيرة</h2>
              <span class="pill pill-neutral">${orders.length} طلب</span>
            </div>
            ${ordersHtml}
          </div>
        </div>
      </div>
    `;

    container.querySelector('[data-go-admin]')?.addEventListener('click', () => navigate('/admin'));
    container.querySelector('[data-refresh]')?.addEventListener('click', loadOrders);

    container.querySelector('#redeem-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = e.target.querySelector('input[name="code"]');
      const btn = container.querySelector('#redeem-btn');
      const code = input.value.trim();
      if (!code) return;
      btn.disabled = true;
      btn.textContent = '...';
      try {
        const res = await api('/api/redeem', { method: 'POST', body: { code } });
        setUser(res.user);
        input.value = '';
        toast(res.message || 'تم التفعيل بنجاح!', 'success');
        draw();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        if (btn.isConnected) {
          btn.disabled = false;
          btn.textContent = 'تفعيل';
        }
      }
    });

    container.querySelector('#order-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = container.querySelector('#order-btn');
      btn.disabled = true;
      btn.textContent = 'جاري الإرسال...';
      try {
        const res = await api('/api/orders', {
          method: 'POST',
          body: {
            category: fd.get('category'),
            title: fd.get('title'),
            details: fd.get('details'),
            contact: fd.get('contact'),
          },
        });
        setUser(res.user);
        orders = [res.order, ...orders];
        toast('تم إرسال طلبك بنجاح!', 'success');
        draw();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        if (btn.isConnected) {
          btn.disabled = false;
          btn.innerHTML = `${icons.send(17)} إرسال الطلب`;
        }
      }
    });

    container.querySelectorAll('[data-cancel-order]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-cancel-order'));
        const ok = await openModal({
          title: 'إلغاء الطلب',
          description: 'هل أنت متأكد من إلغاء الطلب؟ إذا خُصمت نقاط منه فستعود لرصيدك تلقائيًا.',
          confirmText: 'نعم، إلغاء الطلب',
          danger: true,
        });
        if (!ok) return;
        try {
          const res = await api(`/api/orders/${id}/cancel`, { method: 'POST' });
          setUser(res.user);
          orders = orders.map((o) => (o.id === id ? res.order : o));
          toast(
            res.refundedPoints > 0
              ? `تم الإلغاء واسترجاع ${res.refundedPoints} نقطة`
              : 'تم إلغاء الطلب',
            'success'
          );
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  };

  draw();
  await loadOrders();
}
