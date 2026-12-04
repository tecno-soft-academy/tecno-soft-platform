/* سلايدر الصور: بيشتغل مع أي سلايدر في الصفحة (الرئيسية أو صفحة الحضانة) */
(function () {
  var roots = [].slice.call(document.querySelectorAll('.slider[data-count]'));
  roots.forEach(initSlider);

  function initSlider(root) {
    var slides = [].slice.call(root.querySelectorAll('.slide'));
    var dots = [].slice.call(root.querySelectorAll('.slider-dot'));
    if (slides.length < 2) return;

    var index = 0;
    var timer = null;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function show(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (s, n) { s.classList.toggle('is-active', n === index); });
      dots.forEach(function (d, n) { d.classList.toggle('is-active', n === index); });
    }
    function next() { show(index + 1); }
    function prev() { show(index - 1); }

    function start() {
      if (reduce) return;
      stop();
      timer = setInterval(next, 6000);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    var nextBtn = root.querySelector('.slider-nav.next');
    var prevBtn = root.querySelector('.slider-nav.prev');
    if (nextBtn) nextBtn.addEventListener('click', function () { next(); start(); });
    if (prevBtn) prevBtn.addEventListener('click', function () { prev(); start(); });
    dots.forEach(function (d) {
      d.addEventListener('click', function () { show(Number(d.getAttribute('data-goto')) || 0); start(); });
    });

    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', start);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); else stop(); });

    /* سحب بالإصبع على الموبايل */
    var x0 = null;
    root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; stop(); }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { dx > 0 ? prev() : next(); }
      x0 = null;
      start();
    }, { passive: true });

    start();
  }
})();
