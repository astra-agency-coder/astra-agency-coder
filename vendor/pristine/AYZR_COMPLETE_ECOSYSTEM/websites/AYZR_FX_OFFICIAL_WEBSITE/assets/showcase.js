/* ============================================================
   Experience AYZR — محرك المشهد (أمر الجولة قسم 3.4)
   Scroll Progress → المشهد النشط + ميلان الهاتف. بلا Timer عشوائي.
   كل التحريك على CSS variables (transform/opacity فقط).
   ============================================================ */
'use strict';
(function () {
  const section = document.getElementById('axSection');
  if (!section) return;
  const sticky = section.querySelector('.ax-sticky');
  const phone = section.querySelector('.ax-phone');
  const scenes = [...section.querySelectorAll('.ax-scene')];
  const shots = [...section.querySelectorAll('.ax-phone .screen-img')];
  const dots = [...section.querySelectorAll('.ax-progress i')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = () => window.matchMedia('(max-width: 760px)').matches;

  function setActive(idx) {
    scenes.forEach((s, i) => s.classList.toggle('on', i === idx));
    shots.forEach((s, i) => s.classList.toggle('on', i === idx));
    dots.forEach((d, i) => d.classList.toggle('on', i === idx));
    section.dataset.scene = String(idx);
  }

  if (reduced) { setActive(0); return; }

  let ticking = false;
  function update() {
    ticking = false;
    if (isMobile()) return; // الموبايل: نسخة كاروسيل — بلا ميلان مع التمرير
    const rect = section.getBoundingClientRect();
    const vh = window.innerHeight;
    // تقدم القسم: من لحظة التصاقه حتى نهاية Scroll الكلي للقسم (حساب من الأب لا من sticky)
    const total = section.offsetHeight - vh;
    const passed = Math.min(Math.max(-rect.top, 0), Math.max(total, 1));
    const p = total > 0 ? passed / total : 0; // 0 → 1
    const n = scenes.length;
    const seg = Math.min(n - 1, Math.floor(p * n));
    setActive(seg);
    // ميلان محسوب: دخول مائل → استقرار في الوسط → خروج ناعم
    const swing = Math.sin(p * Math.PI);           // 0→1→0 ناعم
    const ry = -24 + swing * 14;                    // -24° → -10° → -24°
    const rx = 6 + Math.sin(p * Math.PI * 2) * 3;   // تموّج خفيف في العمق
    const s = 0.96 + swing * 0.07;                  // تك breath خفيف
    phone.style.setProperty('--ax-ry', ry.toFixed(2) + 'deg');
    phone.style.setProperty('--ax-rx', rx.toFixed(2) + 'deg');
    phone.style.setProperty('--ax-rz', '0deg');
    phone.style.setProperty('--ax-s', s.toFixed(3));
    phone.style.setProperty('--ax-shadow', (0.45 + swing * 0.3).toFixed(2));
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();

  /* الموبايل: مزامنة الكاروسيل مع المشهد النشط */
  const car = section.querySelector('.ax-carousel');
  if (car) {
    car.addEventListener('scroll', () => {
      const i = Math.round(car.scrollLeft / (car.scrollWidth / scenes.length));
      setActive(Math.min(scenes.length - 1, Math.max(0, i)));
    }, { passive: true });
  }
})();
