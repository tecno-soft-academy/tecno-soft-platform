# النشر على Render + Supabase

## ليه الاتنين؟

- **Render (Free Web Service)**: بيشغّل تطبيق Node. الخطة المجانية بتوقف الخدمة بعد 15 دقيقة
  بدون زيارات وبتصحّي في حوالي دقيقة، والملفات المحلية بتتمسح مع كل إعادة تشغيل.
- **Supabase (Free Postgres)**: قاعدة بيانات دائمة مجانًا، عشان بيانات الطلاب والمدفوعات متضيعش.

> ملاحظة: Render Free Postgres بينتهي بعد 30 يوم، عشان كده بنستخدم Supabase.

## الخطوات

1. **Supabase**: اعمل مشروع جديد، وخد `DATABASE_URL` من
   Project Settings → Database → Connection string (URI). استخدم الـ Connection Pooling (port 6543).
2. **Render**: Web Service جديد من الريبو، والإعدادات:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment: `DATABASE_URL` (من Supabase)، `NODE_ENV=production`،
     `ADMIN_EMAIL`، `ADMIN_PASSWORD`، و`SESSION_SECRET`.
3. أول تشغيل بيعمل الجداول والبيانات الأولية تلقائيًا.
4. بعد النشر: افتح `/admin` وغيّر كلمة المرور، وظبّط بيانات الدفع والفيديوهات.

## ملاحظات مهمة

- النسخة الحالية بتستخدم SQLite محليًا. للنشر الدائم لازم تحويل طبقة البيانات إلى Postgres
  (نفس الاستعلامات، مع `pg` بدل `node:sqlite`) — ده الشغل المتبقي قبل النشر الفعلي.
- مجاني Render بيصحّي في ~دقيقة بعد فترة خمول. لو الأكاديمية بدأت تستقبل طلاب بجد،
  خطة Starter بـ 7 دولار شهريًا بتشيل المشكلة دي.
- ربط الدومين: Render → Settings → Custom Domain، وبعدها ضيف الـ DNS records عند مزود الدومين.
