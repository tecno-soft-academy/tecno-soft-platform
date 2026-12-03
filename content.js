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
  }
];

const DEFAULT_SETTINGS = {
  academy_name: 'تكنو سوفت أكاديمية',
  academy_short: 'Tecno Soft',
  tagline: 'تعلّم مهارات المستقبل من مكان واحد',
  hero_title: 'ابدأ رحلتك في البرمجة والتكنولوجيا',
  hero_text: 'كورسات عملية بلغة عربية بسيطة، متابعة مباشرة، وشهادة بعد إتمام الكورس. سجّل حسابك وابدأ من النهاردة.',
  about_text: 'أكاديمية تكنو سوفت متخصصة في تدريس البرمجة وعلوم الحاسب لطلاب المدارس والجامعات. بنشرح خطوة بخطوة وبطريقة عملية، وبنمشي مع الطالب لحد ما يبقى قادر يعمل مشروعه بنفسه.',
  instapay_address: 'amr@instapay',
  vodafone_number: '01000000000',
  whatsapp_number: '201000000000',
  support_email: 'support@tecnosoft.academy',
  address_text: 'بنها - القليوبية - مصر',
  facebook_url: '',
  youtube_url: '',
  announcement: 'التسجيل مفتوح لكورسات الترم الحالي — الأماكن محدودة.',
  payment_note: 'بعد التحويل ابعت رقم العملية من صفحة الكورس، وهنراجع السداد ونفتحلك الكورس على حسابك في أسرع وقت.',
  bank_note: ''
};

module.exports = { COURSES, DEFAULT_SETTINGS };
