(function () {
  var fab = document.getElementById('aiFab');
  var panel = document.getElementById('aiPanel');
  var close = document.getElementById('aiClose');
  var body = document.getElementById('aiBody');
  var form = document.getElementById('aiForm');
  var input = document.getElementById('aiInput');
  if (!fab || !panel || !form) return;

  var history = [];

  function add(text, who) {
    var el = document.createElement('div');
    el.className = 'ai-msg ' + who;
    el.textContent = text;
    body.appendChild(el);
    body.scrollTop = body.scrollHeight;
    return el;
  }

  function open() {
    panel.hidden = false;
    fab.hidden = true;
    setTimeout(function () { input.focus(); }, 50);
  }
  function shut() {
    panel.hidden = true;
    fab.hidden = false;
  }

  fab.addEventListener('click', open);
  close.addEventListener('click', shut);

  body.addEventListener('click', function (e) {
    var chip = e.target.closest('.ai-chip');
    if (chip) send(chip.getAttribute('data-q'));
  });

  var busy = false;
  function send(text) {
    text = String(text || input.value || '').trim();
    if (!text || busy) return;
    busy = true;
    input.value = '';
    add(text, 'user');
    history.push({ role: 'user', text: text });
    var thinking = add('…', 'bot');
    fetch('/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text, history: history.slice(-4) })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        thinking.textContent = data && data.answer ? data.answer : 'حصل خطأ، جرب تاني.';
        history.push({ role: 'assistant', text: thinking.textContent });
      })
      .catch(function () {
        thinking.textContent = 'مش قادر أوصل للسيرفر دلوقتي، جرب تاني بعد شوية.';
      })
      .then(function () {
        busy = false;
        body.scrollTop = body.scrollHeight;
      });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    send();
  });
})();
