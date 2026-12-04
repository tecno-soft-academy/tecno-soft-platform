/* Tecno Soft Academy — install suggestion + service worker registration. */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  var KEY = 'ts_install_dismissed_at';
  var WAIT_DAYS = 30;
  var banner = document.getElementById('installBanner');
  if (!banner) return;

  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
  if (standalone) return;

  var dismissed = 0;
  try { dismissed = Number(localStorage.getItem(KEY) || 0); } catch (e) {}
  if (dismissed && Date.now() - dismissed < WAIT_DAYS * 86400000) return;

  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(navigator.userAgent);
  var HOW = isIOS
    ? ['اضغط زر المشاركة في سفاري', 'اختار «إضافة إلى الشاشة الرئيسية»', 'اضغط «إضافة»']
    : isAndroid
      ? ['افتح قائمة المتصفح (⋮)', 'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»']
      : ['من شريط العنوان اضغط أيقونة التثبيت', 'أو افتح قائمة المتصفح ⋮ واختار «تثبيت التطبيق»'];

  function fillSteps() {
    if (!steps) return;
    steps.innerHTML = '';
    HOW.forEach(function (line) {
      var li = document.createElement('li');
      li.textContent = line;
      steps.appendChild(li);
    });
  }
  var deferred = null;
  var btn = document.getElementById('installBtn');
  var closeBtn = document.getElementById('installClose');
  var steps = document.getElementById('installSteps');
  var text = document.getElementById('installText');

  function show() { banner.hidden = false; document.body.classList.add('install-open'); }
  function hide() { banner.hidden = true; document.body.classList.remove('install-open'); }
  function dismiss() {
    hide();
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    if (steps) steps.hidden = true;
    show();
  });

  window.addEventListener('appinstalled', function () {
    hide();
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  });

  btn.addEventListener('click', function () {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') { hide(); } else { dismiss(); }
        deferred = null;
      }).catch(function () { dismiss(); });
      return;
    }
    if (steps) {
      fillSteps();
      steps.hidden = false;
      if (text) text.textContent = isIOS ? 'من سفاري:' : 'طريقة التثبيت:';
      btn.hidden = true;
    }
  });

  closeBtn.addEventListener('click', dismiss);

  /* Suggest it once, even where the browser has not offered its own prompt yet. */
  setTimeout(function () { if (!deferred) show(); }, isIOS ? 6000 : 12000);
})();
