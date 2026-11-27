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
  const wishesChat = document.getElementById("wishesChat");
  const WISHES_API_URL =
    "https://script.google.com/macros/s/AKfycbx606XjcBd3qqCiHmRgfE-S6G-AubQTOhzlzHTTDMTwTLuTS7tOTyC-7LLdAQM8HaTBYg/exec";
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
    loadWishes();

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

  /* ---------- Wishes from Google Sheet ---------- */

  let serverWishes = [];
  let submittedWishes = [];
  let wishesLoaded = false;
  let wishesLoading = false;

  function formatWishTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      }).format(date);
    } catch (error) {
      return "";
    }
  }

  function normalizeWishes(data) {
    if (!Array.isArray(data)) return [];
    return data
      .map(function (item) {
        if (!item) return null;
        const comment = String(item.comment || "").trim();
        if (!comment) return null;
        return {
          name: String(item.name || "").trim() || "Khách mời",
          comment: comment,
          timestamp: item.timestamp || "",
        };
      })
      .filter(Boolean);
  }

  function getWishes() {
    const seen = new Set();
    const merged = [];

    serverWishes.concat(submittedWishes).forEach(function (wish) {
      const key = (wish.name + "\u0000" + wish.comment).toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(wish);
    });

    merged.sort(function (a, b) {
      const aTime = Date.parse(a.timestamp);
      const bTime = Date.parse(b.timestamp);
      if (!Number.isFinite(aTime) || !Number.isFinite(bTime)) return 0;
      return aTime - bTime;
    });

    return merged;
  }

  function showWishesMessage(message, allowRetry) {
    if (!wishesChat) return;
    wishesChat.textContent = "";

    const status = document.createElement("p");
    status.className = "wishes__status";
    status.textContent = message;
    wishesChat.appendChild(status);

    if (allowRetry) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "wishes__retry";
      retry.textContent = "Thử lại";
      retry.addEventListener("click", function () {
        loadWishes(true);
      });
      wishesChat.appendChild(retry);
    }
  }

  function createWishNode(wish, index) {
    const item = document.createElement("article");
    item.className = "wish";
    item.style.setProperty("--d", Math.min(index, 8) * 0.045 + "s");

    const initial = Array.from(wish.name)[0] || "K";
    const avatar = document.createElement("span");
    avatar.className = "wish__avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = initial.toLocaleUpperCase("vi");

    const bubble = document.createElement("div");
    bubble.className = "wish__bubble";

    const name = document.createElement("p");
    name.className = "wish__name";
    name.textContent = wish.name;

    const text = document.createElement("p");
    text.className = "wish__text";
    text.textContent = wish.comment;

    bubble.appendChild(name);
    bubble.appendChild(text);

    if (wish.timestamp) {
      const date = new Date(wish.timestamp);
      if (!Number.isNaN(date.getTime())) {
        const time = document.createElement("time");
        time.className = "wish__time";
        time.dateTime = date.toISOString();
        time.textContent = formatWishTime(wish.timestamp);
        bubble.appendChild(time);
      }
    }

    item.appendChild(avatar);
    item.appendChild(bubble);
    return item;
  }

  function renderWishes(scrollToEnd) {
    if (!wishesChat) return;

    const wishes = getWishes();
    if (!wishes.length) {
      showWishesMessage(
        "Chưa có lời chúc nào. Hãy gửi lời chúc đầu tiên nhé!"
      );
      return;
    }

    wishesChat.textContent = "";
    const fragment = document.createDocumentFragment();
    wishes.forEach(function (wish, index) {
      fragment.appendChild(createWishNode(wish, index));
    });
    wishesChat.appendChild(fragment);

    if (scrollToEnd) {
      window.requestAnimationFrame(function () {
        wishesChat.scrollTop = wishesChat.scrollHeight;
      });
    }
  }

  function addSubmittedWish(name, comment) {
    const text = String(comment || "").trim();
    if (!text) return;
    submittedWishes.push({
      name: String(name || "").trim() || "Khách mời",
      comment: text,
      timestamp: new Date().toISOString(),
    });
    renderWishes(true);
  }

  async function loadWishes(force) {
    if (!wishesChat || wishesLoading || (wishesLoaded && !force)) return;

    wishesLoading = true;
    if (!getWishes().length) {
      showWishesMessage("Đang tải lời chúc...");
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(function () {
      controller.abort();
    }, 15000);

    try {
      const response = await fetch(WISHES_API_URL, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("HTTP " + response.status);

      const payload = await response.json();
      if (
        !payload ||
        (payload.status && payload.status !== "success") ||
        !Array.isArray(payload.data)
      ) {
        throw new Error("Invalid wishes response");
      }

      serverWishes = normalizeWishes(payload.data);
      wishesLoaded = true;
      renderWishes();
    } catch (error) {
      wishesLoaded = false;
      if (getWishes().length) {
        renderWishes();
      } else {
        showWishesMessage("Không tải được lời chúc. Vui lòng thử lại.", true);
      }
    } finally {
      window.clearTimeout(timeout);
      wishesLoading = false;
    }
  }

  /* ---------- RSVP + Apps Script API ---------- */

  const rsvpForm = document.getElementById("rsvpForm");
  const rsvpSuccess = document.getElementById("rsvpSuccess");
  const rsvpSuccessText = document.getElementById("rsvpSuccessText");
  const rsvpError = document.getElementById("rsvpError");
  const rsvpSubmit = rsvpForm
    ? rsvpForm.querySelector(".rsvp__submit")
    : null;
  const guestCount = document.getElementById("guestCount");
  const defaultRsvpSubmitText = rsvpSubmit
    ? rsvpSubmit.textContent
    : "Gửi xác nhận";

  let rsvpSending = false;

  function setRsvpBusy(busy) {
    rsvpSending = busy;
    if (!rsvpSubmit) return;
    rsvpSubmit.disabled = busy;
    rsvpSubmit.textContent = busy ? "Đang gửi..." : defaultRsvpSubmitText;
    rsvpForm.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function syncAttendance() {
    if (!rsvpForm || !guestCount) return;
    const attendance = rsvpForm.querySelector('input[name="attendance"]:checked');
    const attending = !attendance || attendance.value === "yes";
    guestCount.disabled = !attending;
    guestCount.required = attending;
    if (!attending) guestCount.value = "";
  }

  async function sendRsvpToApi(rsvp) {
    const body = JSON.stringify({
      name: rsvp.name,
      confirm: rsvp.attending ? "Yes" : "No",
      comment: rsvp.comment,
      attendees: rsvp.attending ? rsvp.guests : 0,
    });

    const controller = new AbortController();
    const timeout = window.setTimeout(function () {
      controller.abort();
    }, 15000);

    try {
      const response = await fetch(WISHES_API_URL, {
        method: "POST",
        // Apps Script does not answer CORS preflight, so keep the
        // JSON body under a safelisted content type. doPost still
        // reads it from e.postData.contents.
        headers: {
          "Content-Type": "text/plain;charset=UTF-8",
        },
        body: body,
        cache: "no-store",
        redirect: "follow",
        signal: controller.signal,
      });

      if (!response.ok) throw new Error("HTTP " + response.status);

      const text = await response.text();
      if (!text) return;

      let result = null;
      try {
        result = JSON.parse(text);
      } catch (error) {
        return;
      }

      if (result && result.status && result.status !== "success") {
        throw new Error(result.message || "API error");
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }

  if (rsvpForm) {
    rsvpForm.addEventListener("change", function (event) {
      if (event.target.name === "attendance") syncAttendance();
    });

    rsvpForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (rsvpSending || !rsvpForm.reportValidity()) return;

      const data = new FormData(rsvpForm);
      const name = String(data.get("name") || "").trim();
      const comment = String(data.get("comment") || "").trim();
      const attending = data.get("attendance") === "yes";
      const guests = Number(data.get("guests") || 0);

      if (rsvpError) rsvpError.hidden = true;
      setRsvpBusy(true);

      try {
        await sendRsvpToApi({ name, comment, attending, guests });

        if (attending) {
          rsvpSuccessText.textContent =
            `Cảm ơn ${name}! Gia đình rất mong được đón tiếp bạn` +
            (guests > 1 ? ` cùng ${guests} người` : "") +
            " trong ngày vui.";
        } else {
          rsvpSuccessText.textContent =
            `Cảm ơn ${name} đã phản hồi. Gia đình rất tiếc khi không thể đón tiếp bạn trong ngày vui.`;
        }

        addSubmittedWish(name, comment);

        rsvpForm.hidden = true;
        rsvpSuccess.hidden = false;
        rsvpSuccess.setAttribute("tabindex", "-1");
        rsvpSuccess.focus({ preventScroll: true });
        rsvpSuccess.scrollIntoView({
          block: "nearest",
          behavior: reduceMotion.matches ? "auto" : "smooth",
        });
      } catch (error) {
        if (rsvpError) {
          rsvpError.textContent =
            "Chưa gửi được xác nhận. Vui lòng kiểm tra kết nối và thử lại.";
          rsvpError.hidden = false;
        }
      } finally {
        setRsvpBusy(false);
      }
    });

    syncAttendance();
  }
})();
