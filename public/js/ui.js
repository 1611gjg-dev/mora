export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function toast(message, type = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function statusBadge(status) {
  const map = {
    pending: { label: 'في الانتظار', cls: 'pill-warning' },
    in_progress: { label: 'جاري التنفيذ', cls: 'pill-info' },
    completed: { label: 'مكتمل', cls: 'pill-success' },
    cancelled: { label: 'ملغي', cls: 'pill-danger' },
  };
  const item = map[status] || { label: status, cls: 'pill-neutral' };
  return `<span class="pill ${item.cls}"><span class="dot"></span>${esc(item.label)}</span>`;
}

export function openModal({ title, description, contentHtml = '', confirmText = 'تأكيد', cancelText = 'إلغاء', danger = false }) {
  const root = document.getElementById('modal-root');
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-box" role="dialog" aria-modal="true">
        <h3>${esc(title)}</h3>
        ${description ? `<p>${esc(description)}</p>` : ''}
        <div class="modal-body">${contentHtml}</div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-cancel>${esc(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" data-confirm>${esc(confirmText)}</button>
        </div>
      </div>
    `;

    const cleanup = (val) => {
      backdrop.remove();
      resolve(val);
    };

    backdrop.querySelector('[data-cancel]').addEventListener('click', () => cleanup(null));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup(null);
    });
    backdrop.querySelector('[data-confirm]').addEventListener('click', () => {
      const inputs = {};
      backdrop.querySelectorAll('input, select, textarea').forEach((el) => {
        if (el.name) inputs[el.name] = el.value;
      });
      cleanup(inputs);
    });

    root.appendChild(backdrop);
    const firstInput = backdrop.querySelector('input, select, textarea');
    if (firstInput) firstInput.focus();
  });
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('تم النسخ بنجاح', 'success');
  } catch {
    toast(`انسخ القيمة: ${text}`, 'info');
  }
}
