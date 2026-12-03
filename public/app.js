'use strict';

function copyText(text, btn) {
  const done = () => {
    if (!btn) return;
    const old = btn.textContent;
    btn.textContent = 'تم النسخ ✓';
    setTimeout(() => (btn.textContent = old), 1600);
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(fallback);
  } else {
    fallback();
  }
  function fallback() {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }
}

function selectMethod(method) {
  document.querySelectorAll('.pay-method').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.method === method);
  });
  const insta = document.getElementById('target-instapay');
  const voda = document.getElementById('target-vodafone');
  if (insta) insta.hidden = method !== 'instapay';
  if (voda) voda.hidden = method !== 'vodafone';
  const select = document.getElementById('method-select');
  if (select) select.value = method;
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('.main-nav a');
  if (link) document.body.classList.remove('nav-open');
});
