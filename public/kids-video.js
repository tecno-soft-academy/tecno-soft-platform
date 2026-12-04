/* تبديل فيديوهات تبويب AI Kids: كل تاب بيحمّل مشغّله أول مرة بس */
(function () {
  var box = document.querySelector('.kids-videos');
  if (!box) return;
  var tabs = Array.prototype.slice.call(box.querySelectorAll('.kv-tab'));
  var panes = Array.prototype.slice.call(box.querySelectorAll('.kv-pane'));
  if (tabs.length < 2) return;

  function activate(i) {
    tabs.forEach(function (t, n) {
      t.classList.toggle('is-active', n === i);
      t.setAttribute('aria-selected', n === i ? 'true' : 'false');
    });
    panes.forEach(function (p, n) {
      var on = n === i;
      p.classList.toggle('is-active', on);
      if (on && !p.firstElementChild && p.dataset.embed) {
        p.innerHTML = p.dataset.embed;
      }
    });
  }

  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { activate(i); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' && tabs[i + 1]) { tabs[i + 1].focus(); activate(i + 1); }
      if (e.key === 'ArrowRight' && tabs[i - 1]) { tabs[i - 1].focus(); activate(i - 1); }
    });
  });
})();
