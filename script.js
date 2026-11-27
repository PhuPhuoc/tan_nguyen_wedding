(function () {
  "use strict";

  document.documentElement.classList.add("anim-ready");

  const device = document.getElementById("device");
  const cover = document.getElementById("cover");
  const invitation = document.getElementById("invitation");
  const stage = document.getElementById("stage");
  const trigger = document.querySelector(".env-cta");
  const coverText = document.querySelectorAll(".env-headline, .env-names");
  const namesLine = document.querySelector(".names__line");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const music = document.getElementById("bgMusic");
  const musicToggle = document.getElementById("musicToggle");
  const MUSIC_VOLUME = 0.72;
  let musicStarted = false;
  let musicFadeTimer = 0;

  let opened = false;

  /* ---------- Fit the cover text to its frame ---------- */

  function fitCoverText() {
    for (const el of coverText) {
      el.style.setProperty("--fit", "1");

      const style = getComputedStyle(el);
      const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const contentWidth = el.scrollWidth - padding;
      const available = el.clientWidth - padding;
      const ratio = contentWidth > available + 0.5 ? (available / contentWidth) * 0.98 : 1;
      const fit = Math.max(0.35, Math.min(1, ratio));

      el.style.setProperty("--fit", fit.toFixed(3));
    }
  }

  function fitInvitationNames() {
    if (!namesLine) return;
    namesLine.style.setProperty("--fit", "1");

    const available = namesLine.clientWidth;
    const style = getComputedStyle(namesLine);
    const gap = parseFloat(style.columnGap) || 0;
    const children = Array.from(namesLine.children);
    const contentWidth =
      children.reduce(function (sum, child) {
        return sum + child.getBoundingClientRect().width;
      }, 0) +
      gap * Math.max(0, children.length - 1);

    const fit =
      contentWidth > available + 0.5 ? (available / contentWidth) * 0.98 : 1;
    namesLine.style.setProperty("--fit", Math.min(1, fit).toFixed(3));
  }

  function fitAll() {
    fitCoverText();
    fitInvitationNames();
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitAll);
  } else {
    fitAll();
  }

  if ("ResizeObserver" in window) {
    let frame = 0;
    const observer = new ResizeObserver(function () {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitAll);
    });
    observer.observe(stage);
    if (namesLine) observer.observe(namesLine.parentElement);
  } else {
    window.addEventListener("resize", fitAll);
  }

  /* ---------- Background music ---------- */

  function setMusicState(playing) {
    if (!musicToggle) return;
    musicToggle.classList.toggle("is-playing", playing);
    musicToggle.setAttribute("aria-pressed", playing ? "true" : "false");
    const label = playing ? "Tắt nhạc nền" : "Bật nhạc nền";
    musicToggle.setAttribute("aria-label", label);
    musicToggle.title = label;
  }

  function fadeMusicTo(target) {
    if (!music) return;
    window.clearInterval(musicFadeTimer);

    const start = music.volume;
    if (start >= target - 0.001) {
      music.volume = target;
      return;
    }

    const steps = 30;
    let step = 0;

    musicFadeTimer = window.setInterval(function () {
      step += 1;
      music.volume = Math.min(target, start + ((target - start) * step) / steps);
      if (step >= steps) {
        window.clearInterval(musicFadeTimer);
        musicFadeTimer = 0;
      }
    }, 50);
  }

  function startMusic() {
    if (!music || musicStarted) return;
    musicStarted = true;
    music.volume = 0;

    const playPromise = music.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(function () {
          fadeMusicTo(MUSIC_VOLUME);
          setMusicState(true);
        })
        .catch(function () {
          setMusicState(false);
        });
    } else {
      fadeMusicTo(MUSIC_VOLUME);
      setMusicState(true);
    }
  }

  function toggleMusic() {
    if (!music) return;

    if (music.paused) {
      if (music.ended) music.currentTime = 0;
      const playPromise = music.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(function () {
            fadeMusicTo(MUSIC_VOLUME);
            setMusicState(true);
          })
          .catch(function () {
            setMusicState(false);
          });
      } else {
        fadeMusicTo(MUSIC_VOLUME);
        setMusicState(true);
      }
    } else {
      music.pause();
      setMusicState(false);
    }
  }

  if (musicToggle) {
    musicToggle.addEventListener("click", toggleMusic);
  }

  if (music) {
    music.addEventListener("play", function () {
      setMusicState(true);
    });
    music.addEventListener("pause", function () {
      window.clearInterval(musicFadeTimer);
      musicFadeTimer = 0;
      setMusicState(false);
    });
    music.addEventListener("ended", function () {
      setMusicState(false);
    });
  }

  /* ---------- Opening the envelope ---------- */

  function openEnvelope() {
    if (opened) return;
    opened = true;
    startMusic();

    cover.classList.add("is-opening");
    trigger.setAttribute("aria-expanded", "true");
    trigger.tabIndex = -1;

    window.setTimeout(startReveals, reduceMotion.matches ? 0 : 2400);
    window.setTimeout(finishOpening, reduceMotion.matches ? 180 : 3300);
  }

  function finishOpening() {
    cover.hidden = true;
    cover.classList.add("is-done");
    device.classList.add("is-open");
    invitation.removeAttribute("inert");
    invitation.inert = false;
    invitation.removeAttribute("aria-hidden");
    invitation.scrollTop = 0;
    invitation.focus({ preventScroll: true });
    if (musicToggle) {
      musicToggle.hidden = false;
      setMusicState(music ? !music.paused : false);
    }
    startReveals();
    startGallery();
    startParallax();
  }

  stage.addEventListener("click", openEnvelope);
  trigger.addEventListener("click", openEnvelope);

  /* ---------- Scroll reveal ---------- */

  const revealElements = invitation.querySelectorAll(".reveal");
  const animElements = invitation.querySelectorAll("[data-anim]");
  let revealsStarted = false;

  function startReveals() {
    if (revealsStarted) return;
    revealsStarted = true;

    if (!("IntersectionObserver" in window)) {
      revealElements.forEach((el) => el.classList.add("is-visible"));
      animElements.forEach((el) => el.classList.add("is-in"));
      return;
    }

    const sectionObserver = new IntersectionObserver(
      function (entries) {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          sectionObserver.unobserve(entry.target);
        }
      },
      {
        root: invitation,
        rootMargin: "0px 0px -4% 0px",
        threshold: 0.05,
      }
    );

    revealElements.forEach((el) => sectionObserver.observe(el));

    const animObserver = new IntersectionObserver(
      function (entries) {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          animObserver.unobserve(entry.target);
        }
      },
      {
        root: invitation,
        rootMargin: "0px 0px -6% 0px",
        threshold: 0.12,
      }
    );

    animElements.forEach((el) => animObserver.observe(el));
  }

  /* ---------- Calendar ---------- */

  const LUNAR_DAYS = {
    1: "23", 2: "24", 3: "25", 4: "26", 5: "27", 6: "28",
    7: "29", 8: "30", 9: "1/11", 10: "2", 11: "3", 12: "4",
    13: "5", 14: "6", 15: "7", 16: "8", 17: "9", 18: "10",
    19: "11", 20: "12", 21: "13", 22: "14", 23: "15", 24: "16",
    25: "17", 26: "18", 27: "19", 28: "20", 29: "21", 30: "22",
    31: "23",
  };
  const SPECIAL_DAYS = new Set([20, 27]);

  function buildCalendar() {
    const grid = document.getElementById("calendarGrid");
    if (!grid) return;

    // Monday-first calendar. 1 Dec 2026 is a Tuesday.
    const firstWeekday = (new Date(2026, 11, 1).getDay() + 6) % 7;

    for (let i = 0; i < firstWeekday; i += 1) {
      const blank = document.createElement("div");
      blank.className = "calendar__day calendar__blank";
      blank.setAttribute("aria-hidden", "true");
      grid.appendChild(blank);
    }

    for (let day = 1; day <= 31; day += 1) {
      const cell = document.createElement("div");
      cell.className = "calendar__day";
      cell.setAttribute("role", "gridcell");
      const lunar = LUNAR_DAYS[day];
      cell.setAttribute(
        "aria-label",
        `Ngày ${day} tháng 12 năm 2026${lunar ? `, âm lịch ${lunar}` : ""}`
      );

      if (SPECIAL_DAYS.has(day)) {
        cell.classList.add("is-special");
        const heart = document.createElement("img");
        heart.className = "calendar__heart";
        heart.src = "assets/img/decor/heart-calendar.png";
        heart.alt = "";
        heart.setAttribute("aria-hidden", "true");
        cell.appendChild(heart);
      }

      const number = document.createElement("span");
      number.className = "calendar__num";
      number.textContent = day;
      cell.appendChild(number);

      const lunarLabel = document.createElement("span");
      lunarLabel.className = "calendar__lunar";
      lunarLabel.textContent = lunar || "";
      cell.appendChild(lunarLabel);

      grid.appendChild(cell);
    }
  }

  buildCalendar();

  /* ---------- Countdown ---------- */

  const countdownTarget = new Date(2026, 11, 27, 11, 0, 0);
  const countdownElements = {
    days: document.getElementById("cd-days"),
    hours: document.getElementById("cd-hours"),
    minutes: document.getElementById("cd-minutes"),
    seconds: document.getElementById("cd-seconds"),
  };

  function twoDigits(value) {
    return String(value).padStart(2, "0");
  }

  function updateCountdown() {
    const remaining = Math.max(0, countdownTarget.getTime() - Date.now());
    const totalSeconds = Math.floor(remaining / 1000);

    countdownElements.days.textContent = twoDigits(Math.floor(totalSeconds / 86400));
    countdownElements.hours.textContent = twoDigits(Math.floor((totalSeconds % 86400) / 3600));
    countdownElements.minutes.textContent = twoDigits(Math.floor((totalSeconds % 3600) / 60));
    countdownElements.seconds.textContent = twoDigits(totalSeconds % 60);
  }

  updateCountdown();
  const countdownTimer = window.setInterval(function () {
    updateCountdown();
    if (countdownTarget.getTime() - Date.now() <= 0) {
      window.clearInterval(countdownTimer);
    }
  }, 1000);

  /* ---------- Gallery ---------- */

  const galleryViewport = document.getElementById("galleryViewport");
  const gallerySlides = galleryViewport
    ? Array.from(galleryViewport.querySelectorAll(".gallery__slide"))
    : [];
  const GALLERY_DURATION = 1900;
  const GALLERY_INTERVAL = 3800;

  let activeSlide = 0;
  let galleryStarted = false;
  let galleryVisible = false;
  let galleryCleanupTimer = 0;

  function setGalleryInitialState() {
    gallerySlides.forEach(function (slide, index) {
      slide.classList.toggle("is-active", index === 0);
      slide.classList.remove("is-entering", "is-leaving");
      slide.setAttribute("aria-hidden", index === 0 ? "false" : "true");
    });
  }

  function advanceGallery() {
    if (gallerySlides.length < 2) return;

    const fromIndex = activeSlide;
    const toIndex = (activeSlide + 1) % gallerySlides.length;
    const from = gallerySlides[fromIndex];
    const to = gallerySlides[toIndex];
    activeSlide = toIndex;

    window.clearTimeout(galleryCleanupTimer);

    gallerySlides.forEach(function (slide, index) {
      slide.classList.remove("is-entering", "is-leaving");
      slide.classList.toggle("is-active", index === toIndex);
      slide.setAttribute("aria-hidden", index === toIndex ? "false" : "true");
    });

    void to.offsetWidth;
    void from.offsetWidth;

    to.classList.add("is-entering");
    from.classList.add("is-leaving");

    galleryCleanupTimer = window.setTimeout(function () {
      from.classList.remove("is-leaving");
      to.classList.remove("is-entering");
    }, GALLERY_DURATION);
  }

  function startGallery() {
    if (galleryStarted || !galleryViewport || gallerySlides.length === 0) return;
    galleryStarted = true;
    setGalleryInitialState();

    if (reduceMotion.matches) return;

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        function (entries) {
          galleryVisible = entries[0].isIntersecting;
        },
        { root: invitation, threshold: 0.2 }
      );
      observer.observe(galleryViewport);
    } else {
      galleryVisible = true;
    }

    window.setInterval(function () {
      if (!galleryVisible || document.hidden || reduceMotion.matches) return;
      advanceGallery();
    }, GALLERY_INTERVAL);
  }

  /* ---------- Decorative parallax ---------- */

  const parallaxItems = Array.from(
    invitation.querySelectorAll("[data-parallax]")
  );
  let parallaxStarted = false;
  let parallaxFrame = 0;

  function updateParallax() {
    if (!parallaxItems.length) return;

    if (reduceMotion.matches) {
      parallaxItems.forEach(function (item) {
        item.style.removeProperty("translate");
      });
      return;
    }

    const viewportHeight = invitation.clientHeight;
    const rootTop = invitation.getBoundingClientRect().top;

    parallaxItems.forEach(function (item) {
      const rect = item.getBoundingClientRect();
      const center = rect.top + rect.height / 2 - rootTop;
      const progress = Math.max(
        -1,
        Math.min(1, (center - viewportHeight / 2) / viewportHeight)
      );
      const offset =
        progress * (parseFloat(item.dataset.parallax) || 0);
      item.style.translate = "0 " + offset.toFixed(2) + "px";
    });
  }

  function onParallaxScroll() {
    if (parallaxFrame) return;
    parallaxFrame = window.requestAnimationFrame(function () {
      parallaxFrame = 0;
      updateParallax();
    });
  }

  function startParallax() {
    if (parallaxStarted || !parallaxItems.length) return;
    parallaxStarted = true;
    invitation.addEventListener("scroll", onParallaxScroll, { passive: true });
    window.addEventListener("resize", onParallaxScroll, { passive: true });
    updateParallax();
  }

  /* ---------- RSVP (local UI only) ---------- */

  const rsvpForm = document.getElementById("rsvpForm");
  const rsvpSuccess = document.getElementById("rsvpSuccess");
  const rsvpSuccessText = document.getElementById("rsvpSuccessText");
  const guestCount = document.getElementById("guestCount");

  function syncAttendance() {
    if (!rsvpForm || !guestCount) return;
    const attendance = rsvpForm.querySelector('input[name="attendance"]:checked');
    const attending = !attendance || attendance.value === "yes";
    guestCount.disabled = !attending;
    guestCount.required = attending;
    if (!attending) guestCount.value = "";
  }

  if (rsvpForm) {
    rsvpForm.addEventListener("change", function (event) {
      if (event.target.name === "attendance") syncAttendance();
    });

    rsvpForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!rsvpForm.reportValidity()) return;

      const data = new FormData(rsvpForm);
      const name = String(data.get("name") || "").trim();
      const attending = data.get("attendance") === "yes";
      const guests = Number(data.get("guests") || 1);

      if (attending) {
        rsvpSuccessText.textContent =
          `Cảm ơn ${name}! Gia đình rất mong được đón tiếp bạn` +
          (guests > 1 ? ` cùng ${guests} người` : "") +
          " trong ngày vui.";
      } else {
        rsvpSuccessText.textContent =
          `Cảm ơn ${name} đã phản hồi. Gia đình rất tiếc khi không thể đón tiếp bạn trong ngày vui.`;
      }

      rsvpForm.hidden = true;
      rsvpSuccess.hidden = false;
      rsvpSuccess.setAttribute("tabindex", "-1");
      rsvpSuccess.focus({ preventScroll: true });
      rsvpSuccess.scrollIntoView({
        block: "nearest",
        behavior: reduceMotion.matches ? "auto" : "smooth",
      });
    });

    syncAttendance();
  }
})();
