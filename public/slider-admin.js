/* قبل رفع الصورة: بنقصها على مقاس السلايدر بالظبط (1600×600) عشان تطلع مضبوطة */
(function () {
  var form = document.getElementById('slideForm');
  if (!form) return;
  var input = form.querySelector('input[type=file]');
  if (!input) return;
  var W = 1600, H = 600, busy = false;

  form.addEventListener('submit', function (e) {
    if (busy || form.getAttribute('data-resized') === '1') return;
    var file = input.files && input.files[0];
    if (!file || !/^image\//i.test(file.type)) return;
    e.preventDefault();
    busy = true;
    var img = new Image();
    img.onload = function () {
      try {
        var c = document.createElement('canvas');
        c.width = W; c.height = H;
        var ctx = c.getContext('2d');
        var scale = Math.max(W / img.width, H / img.height);
        var w = img.width * scale, h = img.height * scale;
        ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        c.toBlob(function (blob) {
          if (blob && window.DataTransfer) {
            var dt = new DataTransfer();
            dt.items.add(new File([blob], 'slide.jpg', { type: 'image/jpeg' }));
            input.files = dt.files;
          }
          form.setAttribute('data-resized', '1');
          busy = false;
          form.submit();
        }, 'image/jpeg', 0.86);
      } catch (err) {
        form.setAttribute('data-resized', '1');
        busy = false;
        form.submit();
      }
    };
    img.onerror = function () {
      form.setAttribute('data-resized', '1');
      busy = false;
      form.submit();
    };
    img.src = URL.createObjectURL(file);
  });
})();
