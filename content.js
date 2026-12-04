'use strict';

/* Course catalogue used by both the SQLite seeder and the Postgres initialiser. */

const COURSES = [
  {
    title: 'أساسيات البرمجة بـ Python',
    slug: 'python-basics',
    summary: 'ابدأ من الصفر وتعلّم التفكير البرمجي وكتابة أول برنامج بايثون بنفسك.',
    description:
      'كورس مصمم لطلاب المدارس والجامعات اللي ماعندهمش أي خبرة سابقة. بنبدأ من تعريف البرمجة، وبنشرح المتغيرات والشروط واللوبات والدوال، وكل درس فيه تمارين عملية بنحلها سوا. في آخر الكورس هتكون قادر تعمل برنامج بسيط بإيدك.',
    price: 450,
    old_price: 700,
    cover_emoji: '🐍',
    cover_color: 'blue',
    level: 'مبتدئ',
    duration_hours: '12 ساعة',
    lessons: [
      ['مقدمة: إيه هي البرمجة؟', 'نظرة عامة على اللغة وطريقة تنصيب Python وكتابة أول سطر كود.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', 18, 1],
      ['المتغيرات وأنواع البيانات', 'الأرقام والنصوص والقوائم، وإزاي تخزن بيانات وتستخدمها.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4', 26, 0],
      ['الشروط واتخاذ القرار', 'if و else والمقارنات المنطقية مع تمارين محلولة.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', 24, 0],
      ['اللوبات والتكرار', 'for و while وإزاي تكرر شغل من غير ما تكتبه كل مرة.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4', 30, 0],
      ['الدوال وتنظيم الكود', 'كتابة دوال، البارامترات، وإرجاع القيم.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4', 28, 0],
      ['مشروع نهائي: برنامج إدارة مصاريف', 'نبني مع بعض برنامج صغير بيحسب المصاريف ويطلع تقرير.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4', 35, 0]
    ]
  },
  {
    title: 'تطوير الويب من الصفر',
    slug: 'web-development',
    summary: 'HTML و CSS و JavaScript وتصميم مواقع كاملة تشتغل على الموبايل والكمبيوتر.',
    description:
      'كورس شامل لبناء صفحات الويب: هتتعلم HTML لبناء المحتوى، وCSS لتنسيق الصفحة وتصميمها، وJavaScript لإضافة التفاعل. وبننهي الكورس بمشروع موقع كامل بنستضيفه على الإنترنت مجانًا.',
    price: 750,
    old_price: 1100,
    cover_emoji: '🌐',
    cover_color: 'cyan',
    level: 'مبتدئ إلى متوسط',
    duration_hours: '20 ساعة',
    lessons: [
      ['إزاي بيشتغل الويب', 'المتصفح والسيرفر وملفات الموقع، وأول صفحة HTML.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4', 22, 1],
      ['HTML: بناء المحتوى', 'العناصر، الروابط، الصور، القوائم والجداول.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4', 32, 0],
      ['CSS: التنسيق والألوان', 'المسافات، الخطوط، الألوان، والتصميم المتجاوب.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4', 38, 0],
      ['Flexbox و Grid', 'توزيع العناصر وبناء لayout احترافي.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/VolkswagenGTIReview.mp4', 34, 0],
      ['JavaScript: أول تفاعل', 'المتغيرات، الأحداث، وتغيير الصفحة بالكود.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4', 40, 0],
      ['مشروع: موقع شخصي كامل', 'نبني موقع بورتفوليو وننشره على استضافة مجانية.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WhatCarCanYouGetForAGrand.mp4', 45, 0]
    ]
  },
  {
    title: 'مهارات الحاسب و ICDL',
    slug: 'icdl',
    summary: 'Word و Excel و PowerPoint ومهارات الإنترنت والأمان الرقمي.',
    description:
      'كورس مناسب لكل من يحتاج أساسيات الحاسب للدراسة أو الشغل. بيغطي نظام التشغيل، برامج الأوفيس، التعامل مع الملفات، والإنترنت والبريد الإلكتروني والأمان الرقمي.',
    price: 350,
    old_price: 500,
    cover_emoji: '💻',
    cover_color: 'amber',
    level: 'مبتدئ',
    duration_hours: '10 ساعات',
    lessons: [
      ['نظام التشغيل وإدارة الملفات', 'سطح المكتب، المجلدات، النسخ والبحث عن الملفات.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', 20, 1],
      ['Word: مستندات احترافية', 'التنسيق، الجداول، الصور، وطباعة المستند.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4', 28, 0],
      ['Excel: الجداول والحسابات', 'المعادلات، الدوال الأساسية، والرسوم البيانية.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', 34, 0],
      ['PowerPoint: عروض مقنعة', 'بناء عرض منظم وتنسيقه وإضافة الحركات.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4', 26, 0],
      ['الإنترنت والبريد والأمان', 'البحث الفعال، البريد الإلكتروني، وحماية حساباتك.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4', 24, 0]
    ]
  },
  {
    title: 'تصميم الجرافيك للمبتدئين',
    slug: 'graphic-design',
    summary: 'أساسيات التصميم و Photoshop و Illustrator وإخراج أعمال جاهزة للنشر.',
    description:
      'هتتعلم نظريات الألوان والخطوط والتكوين، وبعدها تطبيق عملي على Photoshop وIllustrator. الكورس مليان تطبيقات: بوست سوشيال ميديا، لوجو، وبروشور.',
    price: 600,
    old_price: 900,
    cover_emoji: '🎨',
    cover_color: 'violet',
    level: 'مبتدئ',
    duration_hours: '15 ساعة',
    lessons: [
      ['أساسيات التصميم والألوان', 'التوازن، التباين، ودائرة الألوان.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4', 25, 1],
      ['Photoshop: واجهة البرنامج', 'الأدوات، الطبقات، والقص والتعديل.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4', 36, 0],
      ['Photoshop: تطبيق عملي', 'تصميم بوست سوشيال ميديا كامل.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4', 40, 0],
      ['Illustrator: تصميم لوجو', 'الأشكال، النصوص، وإخراج اللوجو بصيغ مختلفة.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/VolkswagenGTIReview.mp4', 42, 0]
    ]
  },
  {
    title: 'مقدمة في الذكاء الاصطناعي',
    slug: 'ai-intro',
    summary: 'اعرف يعني إيه ذكاء اصطناعي وإزاي بيشتغل، وجرّب أول أداة بنفسك — كورس مجاني بالكامل.',
    description:
      'كورس مجاني لكل اللي سامع عن الذكاء الاصطناعي وعايز يفهمه من غير تعقيد. بنشرح الفكرة، وإيه الفرق بين الذكاء الاصطناعي وتعلّم الآلة، وإزاي الأدوات اللي بنستخدمها كل يوم شغالة، وإزاي تستخدمها في المذاكرة والشغل بشكل صح.',
    price: 0,
    old_price: 0,
    cover_emoji: '🤖',
    cover_color: 'violet',
    level: 'مبتدئ',
    duration_hours: '4 ساعات',
    lessons: [
      ['إيه هو الذكاء الاصطناعي؟', 'تعريف بسيط بأمثلة من حياتنا اليومية.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', 16, 1],
      ['إزاي الآلة بتتعلم؟', 'فكرة البيانات والتدريب بدون رياضيات.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4', 20, 0],
      ['أدوات AI في المذاكرة والشغل', 'استخدام عملي لأدوات المحادثة والتلخيص.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', 22, 0],
      ['أخلاقيات ومخاطر الاستخدام', 'الأخطاء الشائعة والتحقق من المعلومة.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4', 18, 0]
    ]
  },
  {
    title: 'أساسيات الأمن السيبراني',
    slug: 'cyber-basics',
    summary: 'احمي حسابك وموبايلك من الاختراق والنصب الإلكتروني — كورس مجاني لكل مبتدئ.',
    description:
      'كورس مجاني عملي عن الأمان الرقمي. بنشرح كلمات المرور القوية، والتحقق بخطوتين، وإزاي تكتشف رسالة نصب أو لينك مشبوه، وإيه تعمله لو حسابك اتخترق. مناسب للطلاب وأولياء الأمور.',
    price: 0,
    old_price: 0,
    cover_emoji: '🛡️',
    cover_color: 'cyan',
    level: 'مبتدئ',
    duration_hours: '3 ساعات',
    lessons: [
      ['كلمات المرور والتحقق بخطوتين', 'إعداد حساب آمن في خمس دقايق.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4', 15, 1],
      ['اعرف رسالة النصب', 'علامات التصيّد والروابط المشبوهة.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4', 19, 0],
      ['حماية الموبايل والواتساب', 'إعدادات الخصوصية والنسخ الاحتياطي.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4', 21, 0],
      ['لو حسابك اتخترق: خطة الإنقاذ', 'خطوات مرتبة لاستعادة الحساب.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4', 17, 0]
    ]
  },
  {
    title: 'Excel من الصفر',
    slug: 'excel-basics',
    summary: 'جداول ومعادلات وتنسيق وتقارير بسيطة — كورس مجاني للمبتدئين.',
    description:
      'كورس مجاني في الإكسل من أول خلية لحد عمل تقرير منسق. بنغطي المعادلات الأساسية، والتنسيق الشرطي، والرسوم البيانية، وده بيخدم أي طالب أو موظف محتاج يشتغل ببيانات.',
    price: 0,
    old_price: 0,
    cover_emoji: '📊',
    cover_color: 'amber',
    level: 'مبتدئ',
    duration_hours: '3 ساعات',
    lessons: [
      ['واجهة الإكسل والجداول', 'الصفوف والأعمدة وإدخال البيانات.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4', 14, 1],
      ['المعادلات الأساسية', 'SUM و AVERAGE و IF بأمثلة.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4', 24, 0],
      ['التنسيق والرسوم البيانية', 'تنسيق شرطي ورسم بياني بسيط.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/VolkswagenGTIReview.mp4', 22, 0],
      ['تقرير عملي كامل', 'نبني تقرير مصاريف من الصفر.', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4', 26, 0]
    ]
  }
];

const DEFAULT_SETTINGS = {
  academy_name: 'تكنو سوفت أكاديمية',
  academy_short: 'Tecno Soft',
  tagline: 'تعلّم مهارات المستقبل من مكان واحد',
  hero_title: 'ابدأ رحلتك في البرمجة والتكنولوجيا',
  hero_text: 'كورسات عملية بلغة عربية بسيطة، متابعة مباشرة، وشهادة بعد إتمام الكورس. سجّل حسابك وابدأ من النهاردة.',
  about_text: 'أكاديمية تكنو سوفت متخصصة في تدريس البرمجة وعلوم الحاسب لطلاب المدارس والجامعات. بنشرح خطوة بخطوة وبطريقة عملية، وبنمشي مع الطالب لحد ما يبقى قادر يعمل مشروعه بنفسه.',
  instapay_address: '01284439803',
  vodafone_number: '01284439803',
  whatsapp_number: '201099321173',
  support_email: 'support@tecnosoft.academy',
  address_text: 'بنها - القليوبية - مصر',
  facebook_url: '',
  youtube_url: '',
  announcement: 'التسجيل مفتوح لكورسات الترم الحالي — الأماكن محدودة.',
  payment_note: 'بعد التحويل ابعت رقم العملية من صفحة الكورس، وهنراجع السداد ونفتحلك الكورس على حسابك في أسرع وقت.',
  bank_note: '',
  contact_phone: '01099321173',
  assistant_enabled: '1',
  assistant_faq: `س: عندكم كورسات للمبتدئين؟
ج: أيوه، أغلب الكورسات مستوى «مبتدئ» ومش محتاجة خبرة سابقة.

س: الكورس بيفضل مفتوح لمدة قد إيه؟
ج: الوصول للكورس غير محدود بعد ما يفتح على حسابك.

س: ينفع أدرس من الموبايل؟
ج: أيوه، المنصة شغالة على الموبايل والتابلت والكمبيوتر.`
};

module.exports = { COURSES, DEFAULT_SETTINGS };
