// مرجع حاوية الجزيئات: نوقفها مؤقتاً عند فتح النافذة المنبثقة لتخفيف الحمل
let particlesContainer = null;

window.addEventListener("DOMContentLoaded", () => {
  if (typeof tsParticles === "undefined") {
    console.error("لم يتم تحميل مكتبة tsParticles بشكل صحيح.");
    document.dispatchEvent(new Event("particles-ready")); // لا نترك شاشة التحميل معلّقة
    return;
  }

  // حد واحد للشاشات الصغيرة (هاتف + آيباد صغير)، وهو نفس حد 768px في style.css
  // الشاشات الصغيرة: عدد نجوم ثابت وأصغر حجماً، وشهاب يبدأ من الجهة اليمنى ليقطع مساراً مرئياً
  const phoneQuery = window.matchMedia("(max-width: 768px)");
  // احترام إعداد "تقليل الحركة" في النظام (وميض النجوم والشهب يعملان من JS)
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const buildOptions = (isPhone, reduceMotion) => ({
    fpsLimit: 30, // حركة النجوم بطيئة ولا تحتاج 60 إطاراً
    background: {
      color: {
        value: "transparent"
      }
    },
    particles: {
      number: {
        value: isPhone ? 48 : 150,
        density: {
          enable: !isPhone, // على الهاتف عدد ثابت؛ لا تخفيض مزدوج مع قسمة المساحة
          area: 800
        }
      },
      color: {
        /* لوحة ألوان نجوم ساحرة: كريستالي، فيروزي، أورورا وردي، وذهبي دافئ */
        value: [
          "#ffffff", 
          "#a5f3fc", // Turquoise Sky
          "#f472b6", // Aurora Pink
          "#fef08a", // Warm Gold
          "#c084fc"  // Nebula Violet
        ]
      },
      shape: {
        type: "circle"
      },
      opacity: {
        value: { min: 0.2, max: 0.9 },
        animation: {
          enable: !reduceMotion,
          speed: 0.5,
          sync: false
        }
      },
      size: {
        value: { min: isPhone ? 0.5 : 0.6, max: isPhone ? 1.5 : 1.8 }
      },
      move: {
        enable: false
      }
    },
    emitters: reduceMotion ? [] : {
      direction: "top-right",
      rate: {
        quantity: 1,
        delay: isPhone ? 8 : 6
      },
      size: {
        width: 0,
        height: 0
      },
      // الهاتف: من أعلى اليمين ليعبر الشهاب عرض الشاشة كله بدل ~58px فقط
      position: isPhone ? { x: 90, y: 10 } : { x: 15, y: 25 },
      particles: {
        size: {
          value: { min: 1, max: 2.2 }
        },
        move: {
          speed: 10,
          direction: "bottom-left",
          straight: true,
          outModes: {
            default: "destroy"
          }
        },
        opacity: {
          value: { min: 0, max: 1 },
          animation: {
            enable: true,
            speed: 1.8,
            sync: false,
            startValue: "max",
            destroy: "min"
          }
        },
        color: {
          /* شهاب بلون فيروزي كريستالي ساحر */
          value: ["#e0f2fe", "#38bdf8"]
        }
      }
    },
    interactivity: {
      events: {
        onHover: {
          enable: false
        }
      }
    },
    detectRetina: true
  });

  // التشغيل متسلسل: لا تتداخل إعادة التهيئة مع تحميل لم ينتهِ بعد
  let queue = Promise.resolve();

  function startParticles() {
    queue = queue
      .then(() => {
        if (particlesContainer) {
          particlesContainer.destroy();
          particlesContainer = null;
        }
        return tsParticles.load(
          "tsparticles",
          buildOptions(phoneQuery.matches, motionQuery.matches)
        );
      })
      .then((container) => {
        particlesContainer = container;
        // إن كانت نافذة مشروع مفتوحة أثناء إعادة التهيئة تبقى الحركة متوقفة خلفها
        if (container && document.querySelector(".modal-overlay.active")) container.pause();
        document.dispatchEvent(new Event("particles-ready"));
      })
      .catch(() => {
        document.dispatchEvent(new Event("particles-ready"));
      });
  }

  startParticles();

  // إعادة بناء النجوم فقط عند عبور الحد (تدوير الجهاز أو تغيير حجم النافذة)، وليس عند كل تغيير في العرض
  phoneQuery.addEventListener("change", startParticles);
  motionQuery.addEventListener("change", startParticles);
});

// ==========================================
// النافذة المنبثقة ومعرض الصور (Lightbox)
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const modals = document.querySelectorAll(".modal-overlay");
  const sliders = new Map();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeModal = null;
  let lastFocused = null;

  /* ---------- تحميل صور المشروع مسبقاً ---------- */
  // تبقى الصور lazy في HTML (صفحة خفيفة)، وتتحول إلى eager عند
  // مرور المؤشر/لمس/تركيز البطاقة أو عند فتح النافذة.
  function preloadModal(modal) {
    if (!modal) return;
    modal.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.loading = "eager";
    });
  }

  /* ---------- إنشاء السلايدر (مرة واحدة لكل نافذة) ---------- */
  function createSlider(modal) {
    const track = modal.querySelector(".slider-track");
    const slides = [...modal.querySelectorAll(".modal-slide")];
    const prevBtn = modal.querySelector(".prev-arrow");
    const nextBtn = modal.querySelector(".next-arrow");
    const counter = modal.querySelector(".slide-counter");
    const capTag = modal.querySelector(".caption-tag");
    const capTitle = modal.querySelector(".caption-title");
    const total = slides.length - 1; // بدون بطاقة المقدمة
    let index = 0;

    const isRtl = () => getComputedStyle(track).direction === "rtl";

    // خط المسح المتدرج الذي يرافق حافة الكشف
    const viewport = modal.querySelector(".slider-viewport");
    const wipeLine = document.createElement("div");
    wipeLine.className = "wipe-line";
    wipeLine.setAttribute("aria-hidden", "true");
    viewport.appendChild(wipeLine);

    const WIPE_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
    let runningAnims = [];

    // مدة المسح تُقرأ من متغير CSS (--wipe-duration) ليسهل ضبطها من الملف
    const wipeMs = () => {
      const v = getComputedStyle(modal).getPropertyValue("--wipe-duration").trim();
      const n = parseFloat(v);
      if (!n) return 900;
      return v.endsWith("ms") ? n : n * 1000;
    };

    // إنهاء أي حركة جارية فوراً (عند الضغط السريع المتتالي)
    function settle() {
      runningAnims.forEach((a) => a.cancel());
      runningAnims = [];
      slides.forEach((s) => s.classList.remove("is-leaving"));
    }

    function goTo(i, animate = true, dir) {
      const target = (i + slides.length) % slides.length;
      const prevIndex = index;
      const direction = dir || Math.sign(target - prevIndex) || 1;
      index = target;

      const shouldAnimate = animate && !reduceMotion.matches && target !== prevIndex;

      settle();

      slides.forEach((slide, n) => {
        const current = n === index;
        slide.classList.toggle("is-current", current);
        slide.inert = !current;
        slide.setAttribute("aria-hidden", String(!current));
      });

      if (shouldAnimate) {
        const incoming = slides[index];
        const outgoing = slides[prevIndex];
        const duration = wipeMs();
        const width = viewport.clientWidth;

        // الصورة القادمة تظهر من جهة الاتجاه: التالي في الواجهة العربية يأتي من اليسار (جهة السهم)
        const fromRight = (direction > 0) !== isRtl();

        outgoing.classList.add("is-leaving");

        const clipStart = fromRight ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
        const opts = { duration, easing: WIPE_EASE };

        const reveal = incoming.animate(
          [{ clipPath: clipStart }, { clipPath: "inset(0 0 0 0)" }],
          opts
        );
        const dim = outgoing.animate(
          [{ opacity: 1, scale: 1 }, { opacity: 0.35, scale: 0.97 }],
          { ...opts, fill: "forwards" }
        );
        const x0 = fromRight ? width : 0;
        const x1 = fromRight ? 0 : width;
        const line = wipeLine.animate(
          [
            { transform: `translateX(${x0 - 1.5}px)`, opacity: 0 },
            { opacity: 1, offset: 0.12 },
            { opacity: 1, offset: 0.88 },
            { transform: `translateX(${x1 - 1.5}px)`, opacity: 0 }
          ],
          opts
        );

        runningAnims = [reveal, dim, line];
        reveal.finished.then(() => {
          // نتجاهل الإنهاء إن بدأت حركة أحدث
          if (runningAnims[0] === reveal) settle();
        }).catch(() => {});
      }

      dots.forEach((d, n) => {
        d.classList.toggle("active", n === index);
        n === index ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current");
      });

      const { tag, title } = slides[index].dataset;
      capTag.textContent = tag || "";
      capTitle.textContent = title || "";
      counter.textContent = index === 0 ? `مقدمة / ${total}` : `${index} / ${total}`;
    }

    const next = () => goTo(index + 1, true, 1);
    const prev = () => goTo(index - 1, true, -1);

    prevBtn.addEventListener("click", prev);
    nextBtn.addEventListener("click", next);

    // شريط التقدّم
    const dotsWrap = modal.querySelector(".slider-dots");
    const dots = slides.map((_, n) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "dot";
      b.tabIndex = -1; // التنقل بالكيبورد يتم بالأسهم
      b.setAttribute("aria-label", n === 0 ? "مقدمة" : `الصورة ${n} من ${total}`);
      b.addEventListener("click", () => goTo(n));
      dotsWrap.appendChild(b);
      return b;
    });

    // السحب باللمس: يتجاهل الحركة العمودية
    let startX = 0;
    let startY = 0;
    track.addEventListener("touchstart", (e) => {
      startX = e.changedTouches[0].clientX;
      startY = e.changedTouches[0].clientY;
    }, { passive: true });

    track.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
      // في الواجهة العربية: السحب لليمين = التالي
      const forward = isRtl() ? dx > 0 : dx < 0;
      forward ? next() : prev();
    }, { passive: true });

    // حالات تحميل الصور: spinner أثناء التحميل ورسالة عند الفشل
    slides.forEach((slide) => {
      const img = slide.querySelector(".slide-img");
      if (!img) return; // بطاقة النبذة

      if (img.complete) {
        // مخزّنة في الكاش أو انتهى تحميلها (naturalWidth = 0 تعني فشلاً)
        if (!img.naturalWidth) slide.classList.add("is-error");
        return;
      }

      slide.classList.add("is-loading");
      img.addEventListener("load", () => {
        slide.classList.remove("is-loading");
      }, { once: true });
      img.addEventListener("error", () => {
        slide.classList.remove("is-loading");
        slide.classList.add("is-error");
      }, { once: true });
    });

    goTo(0, false);
    return { goTo, next, prev, isRtl };
  }

  /* ---------- فتح وإغلاق ---------- */
  function openModal(id, opener) {
    const modal = document.getElementById(id);
    if (!modal) return;

    lastFocused = opener || document.activeElement;
    activeModal = modal;
    sliders.get(modal).goTo(0, false);
    preloadModal(modal);

    // إيقاف حركة الخلفية مؤقتاً خلف النافذة
    if (particlesContainer) particlesContainer.pause();

    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    modal.querySelector(".modal-container").focus({ preventScroll: true });
  }

  function closeModal() {
    if (!activeModal) return;
    activeModal.classList.remove("active");
    activeModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    activeModal = null;
    if (particlesContainer) particlesContainer.play();
    if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
  }

  /* ---------- الربط ---------- */
  modals.forEach((modal) => {
    sliders.set(modal, createSlider(modal));
    modal.querySelector(".modal-close").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      // النقر على الخلفية خارج الصورة يغلق النافذة
      if (e.target === modal || e.target.classList.contains("modal-container")) closeModal();
    });
  });

  document.querySelectorAll(".open-modal").forEach((card) => {
    const open = () => openModal(card.dataset.modal, card);

    // ابدأ تحميل صور المشروع قبل أن يضغط الزائر على البطاقة
    const warm = () => preloadModal(document.getElementById(card.dataset.modal));
    card.addEventListener("pointerenter", warm, { once: true });
    card.addEventListener("touchstart", warm, { once: true, passive: true });
    card.addEventListener("focus", warm, { once: true });

    card.addEventListener("click", (e) => { e.preventDefault(); open(); });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
  });

  /* ---------- لوحة المفاتيح ---------- */
  document.addEventListener("keydown", (e) => {
    if (!activeModal) return;
    const slider = sliders.get(activeModal);

    switch (e.key) {
      case "Escape":
        closeModal();
        break;
      case "ArrowLeft":
        e.preventDefault();
        slider.isRtl() ? slider.next() : slider.prev();
        break;
      case "ArrowRight":
        e.preventDefault();
        slider.isRtl() ? slider.prev() : slider.next();
        break;
      case "Home":
        e.preventDefault();
        slider.goTo(0);
        break;
      case "End":
        e.preventDefault();
        slider.goTo(-1);
        break;
      case "Tab": {
        // حبس التركيز داخل النافذة
        const container = activeModal.querySelector(".modal-container");
        const focusables = [...container.querySelectorAll("button:not([disabled])")]
          .filter((el) => el.getClientRects().length > 0);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === container)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        break;
      }
    }
  });
});
// ==========================================
// إخفاء سهم التوجيه بعد أن يبدأ الزائر بالتمرير
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const arrow = document.querySelector(".scroll-down");
  if (!arrow) return;

  const toggleArrow = () => arrow.classList.toggle("is-hidden", window.scrollY > 80);
  window.addEventListener("scroll", toggleArrow, { passive: true });
  toggleArrow();
});

// ==========================================
// قائمة التنقل على الجوال
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.getElementById("main-navigation");
  if (!toggle || !nav) return;

  const mq = window.matchMedia("(max-width: 768px)");
  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "إغلاق قائمة التنقل" : "فتح قائمة التنقل");
    nav.classList.toggle("is-open", open);
  };

  toggle.addEventListener("click", () =>
    setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".site-header")) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  mq.addEventListener("change", () => setOpen(false));
});