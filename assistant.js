'use strict';

/*
 * المساعد الذكي — a grounded answer engine for the platform.
 *
 * It answers from the platform's own data (courses, prices, payment details,
 * contact numbers, announcements) plus an admin-editable FAQ list. No external
 * service and no API key are needed, so it costs nothing and cannot leak data.
 *
 * If ASSISTANT_BASE_URL + ASSISTANT_API_KEY are ever set (any OpenAI-compatible
 * endpoint, e.g. a free OpenRouter/Groq/Gemini key), the same grounded context
 * is sent to that model for a friendlier phrasing; on any error we fall back to
 * the built-in answers, so the widget always replies.
 */

function normalize(text) {
  return String(text || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // تشكيل وتطويل
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(
  'من في علي عن الي الى ان او و ما ماذا هل كيف ايه ايش يعني عايز عاوز ابغى اريد ممكن لو ثم ده دي هذا هذه هو هي انا انت حضرتك مع بعد قبل كل ايضا برضو كمان'.split(
    ' '
  )
);

function tokens(text) {
  return normalize(text)
    .split(' ')
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function money(n) {
  const v = Number(n) || 0;
  if (v <= 0) return 'مجاني';
  return `${v.toLocaleString('en-US')} جنيه`;
}

/* --------------------------------- knowledge -------------------------------- */

function courseLines(courses) {
  return courses
    .map((c) => {
      const price = Number(c.price) <= 0 ? 'مجاني بالكامل' : `${money(c.price)}${c.old_price > c.price ? ` (بدل ${money(c.old_price)})` : ''}`;
      return `- ${c.title}: ${price} • ${c.level} • ${c.lesson_count || ''} درس${c.duration_hours ? ` • ${c.duration_hours}` : ''}\n  ${c.summary}`;
    })
    .join('\n');
}

function knowledge(settings, courses) {
  const paid = courses.filter((c) => Number(c.price) > 0);
  const free = courses.filter((c) => Number(c.price) <= 0);
  const wa = String(settings.whatsapp_number || '').replace(/[^\d]/g, '');

  const entries = [];

  const add = (id, tags, answer) => entries.push({ id, tags, answer });

  add(
    'about',
    'الاكاديميه تكنو سوفت مين احنا نبذه عن شركه منصه',
    `${settings.academy_name} — ${settings.tagline}.\n${settings.about_text}`
  );

  add(
    'courses',
    'الكورسات كورسات المنهج محتوي المواد ايه المتاح',
    `عندنا ${courses.length} كورسات:\n${courseLines(courses)}\nتقدر تشوف كل كورس وتفاصيل دروسه من صفحة «الكورسات» في الموقع.`
  );

  if (paid.length) {
    add(
      'prices',
      'السعر سعر الاسعار بكام كام الثمن تكلفه المدفوع مدفوع',
      `أسعار الكورسات:\n${paid.map((c) => `- ${c.title}: ${money(c.price)}`).join('\n')}`
    );
  }

  if (free.length) {
    add(
      'free',
      'مجاني مجانا ببلاش كورسات مجانيه',
      `عندنا كورسات مجانية بالكامل، مفيش أي دفع:\n${free
        .map((c) => `- ${c.title}`)
        .join('\n')}\nسجّل حسابك واضغط «سجّل مجاناً» والكورس يفتح على طول.`
    );
  }

  add(
    'payment',
    'الدفع دفع ادفع طريقه فودافون كاش انستاباي تحويل فلوس السداد',
    `طرق الدفع: فودافون كاش على ${settings.vodafone_number}، أو إنستاباي على ${settings.instapay_address}.\nالخطوات: حوّل المبلغ، بعدها ادخل صفحة الكورس وابعت رقم العملية، والإدارة بتراجع السداد وتفتح الكورس على حسابك.\n${settings.payment_note || ''}`
  );

  add(
    'enroll',
    'تسجيل اشترك اشتراك اسجل حساب فتح الكورس',
    `عشان تشترك: اعمل حساب من «إنشاء حساب»، بعدها اختار الكورس. الكورس المدفوع بيتم تحويل المبلغ وبعت رقم العملية، والكورس المجاني بيفتح على طول بمجرد ما تضغط «سجّل مجاناً».`
  );

  add(
    'contact',
    'تواصل رقم تليفون موبايل واتساب اتصال كلّم كلم ايميل دعم',
    `تقدر تتواصل معانا على:\n- واتساب: ${wa ? 'https://wa.me/' + wa : '—'}\n- رقم التواصل: ${settings.contact_phone || '—'}\n- إيميل: ${settings.support_email || '—'}\n${settings.address_text ? '- العنوان: ' + settings.address_text : ''}`
  );

  add(
    'certificate',
    'شهاده شهادات اتماcertificate خلصت الكورس',
    'بعد ما تخلّص دروس الكورس بتاخد شهادة إتمام، ومتابعة من المهندسين المدربين طول الكورس.'
  );

  add(
    'video',
    'الفيديو فيديوهات مشاهده تحميل اللينك المحاضرات',
    'الدروس بتتشاف من حسابك بعد ما الكورس يتفتح. الفيديوهات محمية وبتشتغل داخل المنصة فقط، والتحميل المباشر مش متاح.'
  );

  add(
    'levels',
    'المستوي مستوي مبتدئ متقدم خبره مبتدء',
    `الكورسات عندنا لكل المستويات، وأغلبها «مبتدئ» يعني مش محتاج خبرة سابقة. تفاصيل كل كورس ومستواه على صفحته.`
  );

  if (settings.announcement) add('announcement', 'اعلان اخبار جديد عروض خصم', settings.announcement);

  // Admin-editable FAQ: each block is "س: ..." then "ج: ..."
  const faq = String(settings.assistant_faq || '');
  const blocks = faq.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  blocks.forEach((block, i) => {
    const qm = block.match(/^(?:س|Q)\s*[:：]\s*([\s\S]*?)(?:\n(?:ج|A)\s*[:：]\s*([\s\S]*))?$/i);
    if (qm && qm[2]) entries.push({ id: `faq${i}`, tags: qm[1], answer: qm[2].trim() });
    else if (block.includes('|')) {
      const [q, a] = block.split('|');
      if (q && a) entries.push({ id: `faq${i}`, tags: q, answer: a.trim() });
    }
  });

  return entries;
}

/* ---------------------------------- scoring --------------------------------- */

function score(entry, qTokens, question) {
  const tagTokens = tokens(entry.tags);
  let s = 0;
  for (const t of qTokens) {
    if (tagTokens.includes(t)) s += 3;
    else if (tagTokens.some((tag) => tag.length > 3 && (tag.startsWith(t) || t.startsWith(tag)))) s += 1.5;
  }
  const norm = normalize(question);
  if (entry.id === 'prices' && /كام|بكام|سعر|اسعار|ثمن/.test(norm)) s += 2;
  if (entry.id === 'payment' && /دفع|فودافون|انستابي|تحويل|سداد/.test(norm)) s += 2;
  if (entry.id === 'free' && /مجان|ببلاش/.test(norm)) s += 2;
  if (entry.id === 'contact' && /رقم|واتساب|تليفون|اتصال|ايميل/.test(norm)) s += 2;
  return s;
}

const GREETING = /^(اهلا|هاي|هلا|السلام|صباح|مساء|ازيك|مرحبا|hi|hello|salam)/;
const THANKS = /(شكرا|متشكر|تسلم|جزاك|thanks)/;

/* ---------------------------------- answers --------------------------------- */

function ruleAnswer(question, settings, courses) {
  const q = normalize(question);
  if (!q) return { answer: 'اكتب سؤالك وأنا أساعدك 🙂', source: 'empty' };

  if (GREETING.test(q)) {
    return {
      answer: `أهلاً بيك في ${settings.academy_name} 👋\nأقدر أساعدك في: أسعار الكورسات، طرق الدفع، الكورسات المجانية، والتواصل معانا.`,
      source: 'greeting'
    };
  }
  if (THANKS.test(q)) return { answer: 'العفو 🙂 تحت أمرك في أي وقت.', source: 'thanks' };

  // a specific course mentioned by name?
  const qTokens = tokens(question);
  let bestCourse = null;
  let bestCourseScore = 0;
  for (const c of courses) {
    const ct = tokens(`${c.title} ${c.summary}`);
    let s = 0;
    for (const t of qTokens) if (ct.includes(t)) s += 1;
    if (s > bestCourseScore) {
      bestCourseScore = s;
      bestCourse = c;
    }
  }
  if (bestCourse && bestCourseScore >= 2 && qTokens.length <= 6) {
    const price = Number(bestCourse.price) <= 0 ? 'مجاني بالكامل' : money(bestCourse.price);
    return {
      answer: `كورس ${bestCourse.title}\nالسعر: ${price}\nالمستوى: ${bestCourse.level}${bestCourse.duration_hours ? ` • المدة: ${bestCourse.duration_hours}` : ''}${bestCourse.lesson_count ? ` • ${bestCourse.lesson_count} درس` : ''}\n${bestCourse.summary}\n\nتقدر تشوف الدروس من صفحة الكورس.`,
      source: 'course'
    };
  }

  const entries = knowledge(settings, courses);
  const scored = entries
    .map((e) => ({ e, s: score(e, qTokens, question) }))
    .sort((a, b) => b.s - a.s);

  if (!scored.length || scored[0].s < 2) {
    return {
      answer: `مش متأكد إني فهمت السؤال 🤔\nجرّب تسألني عن: أسعار الكورسات، الكورسات المجانية، طرق الدفع، أو أرقام التواصل.`,
      source: 'fallback'
    };
  }
  return { answer: scored[0].e.answer, source: scored[0].e.id };
}

/* ------------------------------- optional LLM ------------------------------- */

function llmConfigured() {
  return Boolean(process.env.ASSISTANT_API_KEY && process.env.ASSISTANT_BASE_URL);
}

async function llmAnswer(question, settings, courses, history = []) {
  const context = knowledge(settings, courses)
    .map((e) => `### ${e.id}\n${e.answer}`)
    .join('\n\n');
  const system = `أنت مساعد ${settings.academy_name} على موقع الأكاديمية. بتتكلم مصري بسيط ومهذب.\nقواعد صارمة: استخدم المعلومات الموجودة في «معلومات الأكاديمية» فقط. متخترعش أسعار أو أرقام أو مواعيد. لو المعلومة مش موجودة قول: «مش عندي المعلومة دي، تقدر تتواصل معانا على ${settings.contact_phone || settings.support_email}». خلّي الرد قصير (٤ سطور كحد أقصى) ومنسق.\n\nمعلومات الأكاديمية:\n${context}`;
  const body = {
    model: process.env.ASSISTANT_MODEL || 'meta-llama/llama-3.1-8b-instruct:free',
    messages: [
      { role: 'system', content: system },
      ...history.slice(-4).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 500) })),
      { role: 'user', content: String(question).slice(0, 500) }
    ],
    temperature: 0.3,
    max_tokens: 300
  };
  const res = await fetch(process.env.ASSISTANT_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ASSISTANT_API_KEY}`
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error('llm ' + res.status);
  const data = await res.json();
  const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!text) throw new Error('llm empty');
  return String(text).trim();
}

async function answer(question, settings, courses, history) {
  const base = ruleAnswer(question, settings, courses);
  if (!llmConfigured()) return base;
  // the model only rewrites a grounded answer; anything wrong falls back
  try {
    const text = await llmAnswer(question, settings, courses, history);
    return { answer: text, source: base.source + '+llm' };
  } catch (err) {
    return base;
  }
}

module.exports = { answer, ruleAnswer, knowledge, normalize };
