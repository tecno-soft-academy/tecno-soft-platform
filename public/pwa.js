/* Tecno Soft Academy — install suggestion + service worker registration.
   هدفه: التثبيت يبقى خطوة واحدة لما المتصفح يسمح، ولو إحنا جوه متصفح
   فيسبوك/إنستجرام (اللي مش بيدعم التثبيت) نقول له يفتح اللينك في كروم. */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  var KEY = 'ts_install_dismissed_at';
  var WAIT_DAYS = 7;
  var banner = document.getElementById('installBanner');
  if (!banner) return;

  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;
  if (standalone) return;

  var dismissed = 0;
  try { dismissed = Number(localStorage.getItem(KEY) || 0); } catch (e) {}
  if (dismissed && Date.now() - dismissed < WAIT_DAYS * 86400000) return;

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);

  /* متصفحات جوه تطبيقات: التثبيت مش متاح فيها أصلاً */
  var inApp = '';
  if (/FBAN|FBAV|FB_IAB|FB4A|FBIOS/i.test(ua)) inApp = 'فيسبوك';
  else if (/Instagram/i.test(ua)) inApp = 'إنستجرام';
  else if (/\bLine\//i.test(ua)) inApp = 'لاين';
  else if (/WhatsApp/i.test(ua)) inApp = 'واتساب';
  else if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) inApp = 'تيك توك';
  else if (/Snapchat/i.test(ua)) inApp = 'سناب شات';
  else if (/Twitter/i.test(ua)) inApp = 'تويتر';
  else if (/MicroMessenger/i.test(ua)) inApp = 'وي شات';

  var titleEl = document.getElementById('installTitle');
  var textEl = document.getElementById('installText');
  var stepsEl = document.getElementById('installSteps');
  var btn = document.getElementById('installBtn');
  var copyBtn = document.getElementById('installCopy');
  var closeBtn = document.getElementById('installClose');
  var deferred = null;
  var copyTimer = null;

  function show() { banner.hidden = false; document.body.classList.add('install-open'); }
  function hide() { banner.hidden = true; document.body.classList.remove('install-open'); }
  function dismiss() {
    hide();
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  }

  function setSteps(lines) {
    if (!stepsEl) return;
    stepsEl.innerHTML = '';
    (lines || []).forEach(function (line) {
      var li = document.createElement('li');
      li.textContent = line;
      stepsEl.appendChild(li);
    });
    stepsEl.hidden = !(lines && lines.length);
  }

  function setTitle(t) { if (titleEl) titleEl.textContent = t; }
  function setText(t) { if (textEl) textEl.textContent = t; }

  function pageLink() {
    return location.origin + location.pathname + location.search;
  }

  function copyLink() {
    var link = pageLink();
    function done() {
      if (!copyBtn) return;
      copyBtn.textContent = 'اتنسخ ✓';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { copyBtn.textContent = 'انسخ اللينك'; }, 2500);
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = link;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function chromeIntent() {
    var rest = location.host + location.pathname + location.search;
    return 'intent://' + rest + '#Intent;scheme=https;package=com.android.chrome;' +
      'S.browser_fallback_url=' + encodeURIComponent(location.href) + ';end';
  }

  /* 1) جوه متصفح تطبيق (فيسبوك لايت مثلاً): مفيش تثبيت، نطلّعه على كروم */
  if (inApp) {
    setTitle('التثبيت مش متاح جوه ' + inApp);
    setText(isIOS
      ? 'افتح اللينك في سفاري عشان تضيفها على الشاشة.'
      : 'افتح اللينك في كروم عشان تثبتها في خطوة واحدة.');
    setSteps([]);
    if (btn) {
      if (isIOS) {
        btn.hidden = true;
        if (copyBtn) { copyBtn.hidden = false; copyBtn.textContent = 'انسخ اللينك'; }
      } else {
        btn.hidden = false;
        btn.textContent = 'افتح في كروم';
        if (copyBtn) copyBtn.hidden = false;
      }
    }
    btn && btn.addEventListener('click', function () {
      if (isIOS) return;
      location.href = chromeIntent();
      setTimeout(function () {
        setText('لو كروم مفتحش، اضغط «انسخ اللينك» والصقه في كروم.');
        if (copyBtn) copyBtn.hidden = false;
      }, 1200);
    });
    copyBtn && copyBtn.addEventListener('click', copyLink);
    closeBtn && closeBtn.addEventListener('click', dismiss);
    setTimeout(show, 1200);
    return;
  }

  /* 2) كروم/أندرويد: زرار تثبيت واحد لما المتصفح يسمح */
  var installed = false;

  function usePrompt() {
    deferred.prompt();
    var choice = deferred.userChoice;
    deferred = null;
    if (choice && choice.then) {
      choice.then(function (res) {
        if (res && res.outcome === 'accepted') { installed = true; hide(); }
        else dismiss();
      }).catch(function () { dismiss(); });
    } else {
      dismiss();
    }
  }

  function oneTap() {
    setTitle('ثبّت المنصة على شاشة موبايلك');
    setText('خطوة واحدة وهتلاقي أيقونة للمنصة على الشاشة.');
    setSteps([]);
    if (btn) { btn.hidden = false; btn.textContent = 'تثبيت الآن'; }
    if (copyBtn) copyBtn.hidden = true;
  }

  function manual() {
    if (isIOS) {
      setTitle('أضف المنصة على شاشة الآيفون');
      setText('من سفاري، خطوتين بس:');
      setSteps(['اضغط زر المشاركة (المربع اللي بسهم) تحت', 'اختار «إضافة إلى الشاشة الرئيسية» ثم «إضافة»']);
      if (btn) btn.hidden = true;
    } else {
      setTitle('ثبّت المنصة على جهازك');
      setText(isAndroid
        ? 'من قائمة كروم (⋮) فوق اختار «تثبيت التطبيق».'
        : 'من شريط العنوان اضغط أيقونة التثبيت، أو من ⋮ اختار «تثبيت التطبيق».');
      setSteps([]);
      if (btn) { btn.hidden = false; btn.textContent = 'طريقة التثبيت'; }
    }
    if (copyBtn) copyBtn.hidden = true;
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    /* سفاري على الآيفون مش بيدعم البرومبت ده أصلاً، وسياسة آبل إن التثبيت يدوي */
    if (isIOS) return;
    e.preventDefault();
    deferred = e;
    oneTap();
    show();
  });

  window.addEventListener('appinstalled', function () {
    installed = true;
    hide();
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  });

  btn && btn.addEventListener('click', function () {
    if (deferred) return usePrompt();
    if (isIOS) return;
    /* مفيش برومبت جاهز: نعرض الخطوة الوحيدة بوضوح */
    setText('من ⋮ فوق في كروم اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
    btn.hidden = true;
  });

  closeBtn && closeBtn.addEventListener('click', dismiss);

  manual();
  /* نعرضها بسرعة على الموبايل، والمتصفح لو عرض برومبت بعدين بنرقّيها لخطوة واحدة */
  setTimeout(function () { if (!installed) show(); }, isIOS ? 2500 : 1800);
})();
