/* قبل رفع الصورة: بنظبط مقاسها على مقاس المكان اللي هتظهر فيه.
   - سلايدر الرئيسية (cover): قص على 1600×600 بالظبط.
   - صور الحضانة (fit): تصغير مع الحفاظ على النسبة الكاملة من غير قص. */
(function () {
  var form = document.getElementById('slideForm');
  if (!form) return;
  var input = form.querySelector('input[type=file]');
  if (!input) return;
  var FIT = form.getAttribute('data-mode') === 'fit';
  var W = 1600, H = 600, MAX = 1600;
  var busy = false;

  form.addEventListener('submit', function (e) {
    if (busy || form.getAttribute('data-resized') === '1') return;
    var file = input.files && input.files[0];
    if (!file || !/^image\//i.test(file.type)) return;
    e.preventDefault();
    busy = true;

    function submitOriginal() {
      form.setAttribute('data-resized', '1');
      busy = false;
      form.submit();
    }

    var img = new Image();
    img.onload = function () {
      try {
        var c = document.createElement('canvas');
        var ctx;
        if (FIT) {
          var scale = Math.min(MAX / img.width, MAX / img.height, 1);
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
        } else {
          c.width = W;
          c.height = H;
          ctx = c.getContext('2d');
          var cover = Math.max(W / img.width, H / img.height);
          var w = img.width * cover, h = img.height * cover;
          ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        }
        c.toBlob(function (blob) {
          if (blob && window.DataTransfer) {
            var dt = new DataTransfer();
            dt.items.add(new File([blob], 'slide.jpg', { type: 'image/jpeg' }));
            input.files = dt.files;
          }
          submitOriginal();
        }, 'image/jpeg', 0.86);
      } catch (err) {
        submitOriginal();
      }
    };
    img.onerror = submitOriginal;
    img.src = URL.createObjectURL(file);
  });
})();
