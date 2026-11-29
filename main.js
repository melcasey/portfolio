/* Mel Casey — single page. No dependencies, no build step. */
(() => {
  "use strict";

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Nav links glide to their section (normal scrolling is left alone) ---------- */
  let glideRaf = 0;
  const glideTo = (y) => {
    cancelAnimationFrame(glideRaf);
    const start = scrollY, dist = y - start;
    if (reduceMotion || Math.abs(dist) < 2) { scrollTo(0, y); return; }
    const dur = Math.min(1400, 500 + Math.abs(dist) * 0.35);
    const t0 = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);   // easeInOutCubic
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      scrollTo(0, start + dist * ease(k));
      if (k < 1) glideRaf = requestAnimationFrame(step);
    };
    glideRaf = requestAnimationFrame(step);
  };
  // If the visitor scrolls themselves mid-glide, let them take over
  ["wheel", "touchstart", "keydown"].forEach((ev) => addEventListener(ev, () => cancelAnimationFrame(glideRaf), { passive: true }));
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      const section = id.length > 1 ? document.querySelector(id) : null;
      if (!section && id !== "#top") return;
      e.preventDefault();
      // Land with the section's title just under the sticky nav
      const anchor = section ? section.querySelector(".label") || section : null;
      const y = anchor ? anchor.getBoundingClientRect().top + scrollY - 96 : 0;
      glideTo(Math.max(0, y));
      history.replaceState(null, "", id);
    });
  });


  /* ---------- Load-in ----------
     1. The headline arrives word by word
     2. then "Open to opportunities" and the top bar (name + time)
     3. then Selected work
     4. then everything below, section by section as you scroll to it */
  const title = document.querySelector(".hero__title");
  const words = title.textContent.trim().split(/\s+/);
  title.setAttribute("aria-label", title.textContent.trim());
  title.textContent = "";
  words.forEach((w, i) => {
    const span = document.createElement("span");
    span.className = "w";
    span.setAttribute("aria-hidden", "true");
    span.textContent = w;
    span.style.setProperty("--wd", `${(0.2 + i * 0.075).toFixed(3)}s`);
    title.append(span, i < words.length - 1 ? " " : "");
  });
  const titleEnd = 0.2 + words.length * 0.075 + 0.45;       // seconds until the last word has mostly landed
  const intro = [
    [document.querySelector(".hero__sub"), titleEnd - 0.25],
    [document.querySelector(".topbar"), titleEnd + 0.1],
    ...[...document.querySelectorAll("#work .reveal")].map((el, i) => [el, titleEnd + 0.45 + i * 0.12]),
  ];
  intro.forEach(([el, d]) => { if (el) el.dataset.d = d.toFixed(2); });
  const introOver = performance.now() + (titleEnd + 1.2) * 1000;
  requestAnimationFrame(() => title.classList.add("is-in"));

  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      entries
        .filter((e) => e.isIntersecting)
        .forEach((e) => {
          const el = e.target;
          // Intro pieces keep their place in the opening sequence; later sections cascade gently
          const d = el.dataset.d && performance.now() < introOver ? el.dataset.d : Math.min(i++ * 0.1, 0.6);
          el.style.setProperty("--d", `${d}s`);
          el.classList.add("is-in");
          // Once loaded in, drop the slow load-in timing so later fades (e.g. while previewing a
          // project) are quick and in step with everything else
          setTimeout(() => el.classList.add("is-settled"), (parseFloat(d) + 1.6) * 1000);
          io.unobserve(el);
        });
    }, { rootMargin: "0px 0px 8% 0px" }); // start just before things scroll into view
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-in"));
    title.classList.add("is-in");
  }


  /* ---------- Melbourne time ---------- */
  const clockEl = document.getElementById("clock");
  const timeFmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Melbourne",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  const tick = () => { clockEl.textContent = timeFmt.format(new Date()).replace(/\s?([ap])m/i, (m, a) => ` ${a.toUpperCase()}M`); };
  tick();
  setInterval(tick, 15000);

  // How far Melbourne is ahead of / behind the visitor, in plain English
  const tipEl = document.getElementById("tz-diff");
  const clockBtn = document.querySelector(".clock");
  const offsetMinutes = (timeZone) => {
    const now = new Date();
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
        .formatToParts(now).map((x) => [x.type, x.value])
    );
    const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    return Math.round((asUTC - now.getTime()) / 60000);
  };
  const updateTip = () => {
    // Time zones move in 15-minute steps, so round away any leftover seconds
    const diff = Math.round((offsetMinutes("Australia/Melbourne") + new Date().getTimezoneOffset()) / 15) / 4;
    if (diff === 0) { tipEl.textContent = "Same time as you!"; return; }
    const n = Math.abs(diff);
    const amount = Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, "");
    tipEl.textContent = `${amount} ${n === 1 ? "hour" : "hours"} ${diff > 0 ? "ahead of" : "behind"} you`;
  };
  updateTip();
  clockBtn.addEventListener("mouseenter", updateTip);
  // Tap to show on touch screens
  clockBtn.addEventListener("click", (e) => { e.stopPropagation(); updateTip(); clockBtn.classList.toggle("is-open"); });
  document.addEventListener("click", () => clockBtn.classList.remove("is-open"));



  const hoverMode = matchMedia("(hover: hover) and (min-width: 1000px)");

  /* ---------- Project hover preview (desktop) ---------- */
  const peek = document.querySelector(".peek");
  const peekFrame = peek.querySelector(".peek__frame");
  const peekMedia = peek.querySelector(".peek__media");
  const peekLinks = peek.querySelector(".peek__links");
  const peekTitle = peek.querySelector(".peek__title");
  const peekDesc = peek.querySelector(".peek__desc");
  // Descriptions are our own static markup (they can contain the "on stage" link)
  const setCap = (title, descHTML) => { peekTitle.textContent = title; peekDesc.innerHTML = descHTML; };
  // The preview simply fades in and out, like the rest of the page. Each project starts its
  // fade fresh rather than cross-fading from the previous one.
  let fadeTimer = 0;
  const fadeIn = () => {
    clearTimeout(fadeTimer);
    peek.style.transition = "none";
    peek.classList.remove("is-shown");
    peek.offsetHeight;
    peek.style.transition = "";
    peek.classList.add("is-shown");
  };
  let peekKey = null;
  let peekSection = null;
  let hideTimer = 0;
  const GAP = 24; // space between the image and video on Inspections

  // Vertically centre the whole card (media + caption) in the screen, never off the top
  const placePeek = () => {
    if (!peekKey) return;
    const h = peek.offsetHeight || 420;
    peek.style.top = `${Math.round(Math.max(24, (innerHeight - h) / 2))}px`;
  };
  addEventListener("scroll", () => { if (peekKey) placePeek(); }, { passive: true });
  addEventListener("resize", () => { if (peekKey) placePeek(); });
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (peekKey) placePeek(); }).observe(peek);

  // The real images (and the Inspections video), each at its own shape, capped to stay on screen
  const fillMedia = (items) => {
    peekMedia.querySelectorAll("video").forEach((v) => v.pause());
    peekMedia.innerHTML = "";
    const maxW = peek.clientWidth || 460;
    const maxH = innerHeight * 0.52;
    const sum = items.reduce((t, m) => t + m.aspect, 0);
    const gaps = GAP * (items.length - 1);
    const h = Math.min(maxH, (maxW - gaps) / sum);
    peekFrame.style.width = `${Math.round(h * sum + gaps)}px`;
    items.forEach((m) => {
      const el = document.createElement(m.video ? "video" : "img");
      el.className = "peek__slot";
      el.src = m.src;
      el.style.width = `${Math.round(h * m.aspect)}px`;
      el.style.height = `${Math.round(h)}px`; // explicit, so a video has its size before it loads
      if (m.video) { el.muted = true; el.loop = true; el.playsInline = true; el.autoplay = true; el.play().catch(() => {}); }
      else el.alt = "";
      peekMedia.appendChild(el);
    });
  };

  const showPeek = ({ key, media, title = "", desc = "", links = "", section }) => {
    clearTimeout(hideTimer);
    if (peekKey === key) return;
    peekKey = key;
    if (peekSection && peekSection !== section) peekSection.classList.remove("is-focus");
    peekSection = section;
    section.classList.add("is-focus");
    document.body.classList.add("is-peeking");
    peek.classList.add("is-visible");
    fillMedia(media);
    peekLinks.innerHTML = links;
    setCap(title, desc);
    placePeek();
    fadeIn();
  };
  const hidePeek = () => {
    clearTimeout(hideTimer);
    if (!peekKey) return;
    peekKey = null;
    setActive(null);
    document.body.classList.remove("is-peeking");
    if (peekSection) peekSection.classList.remove("is-focus");
    peek.classList.remove("is-shown");
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      if (peekKey) return;
      peek.classList.remove("is-visible");
      peekLinks.innerHTML = "";
      peekMedia.querySelectorAll("video").forEach((v) => v.pause());
    }, 750); // matches the fade-out duration in styles.css
  };
  // A short grace period lets the cursor travel from the list onto the preview to use its links
  const hideSoon = () => { clearTimeout(hideTimer); hideTimer = setTimeout(hidePeek, 260); };
  peek.addEventListener("mouseenter", () => clearTimeout(hideTimer));
  peek.addEventListener("mouseleave", () => { if (hoverMode.matches) hideSoon(); });



  /* ---------- Work rows: hover (desktop) / tap to expand (touch) ---------- */
  const workSection = document.getElementById("work");
  const list = document.querySelector(".work__list");
  const rows = [...list.querySelectorAll(".row")];

  function setActive(row) {
    rows.forEach((r) => r.classList.toggle("is-active", r === row));
    list.classList.toggle("has-active", !!row);
  }

  rows.forEach((row) => {
    const head = row.querySelector(".row__head");
    // The preview uses the same media as the phone view (images, and the Inspections video)
    const media = [...row.querySelectorAll(".row__media > img, .row__media > video")].map((el) => ({
      src: el.getAttribute("src"),
      video: el.tagName === "VIDEO",
      aspect: parseFloat(el.dataset.aspect) || parseFloat(row.dataset.aspect) || 4 / 3,
    }));
    const data = {
      key: row.dataset.img,
      media,
      title: row.querySelector(".row__headline").textContent,
      desc: row.querySelector(".row__desc").innerHTML,
      links: row.querySelector(".row__links") ? row.querySelector(".row__links").innerHTML : "",
      section: workSection,
    };
    const enter = () => {
      if (!hoverMode.matches) return;
      setActive(row);
      showPeek(data);
    };
    head.addEventListener("mouseenter", enter);
    head.addEventListener("focus", enter);
    head.addEventListener("blur", () => { if (hoverMode.matches) hideSoon(); });
    head.addEventListener("click", () => { if (!hoverMode.matches) toggleRow(row); });
    // Keyboard: Tab from a project row moves into its preview's links
    head.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || e.shiftKey || !hoverMode.matches) return;
      const links = peek.querySelectorAll("a[href]");
      if (!links.length) return;
      e.preventDefault();
      peekHead = head;
      links[0].focus();
    });
  });

  // …and Tab past the last preview link carries on to whatever comes after that row
  let peekHead = null;
  const pageFocusables = () => [...document.querySelectorAll("a[href], button, [tabindex]:not([tabindex='-1'])")]
    .filter((el) => !peek.contains(el) && el.getClientRects().length);
  peek.addEventListener("focusin", () => clearTimeout(hideTimer));
  peek.addEventListener("focusout", (e) => {
    if (!peek.contains(e.relatedTarget) && !(e.relatedTarget && e.relatedTarget.closest(".work__list"))) hideSoon();
  });
  peek.addEventListener("keydown", (e) => {
    if (!peekHead) return;
    const links = [...peek.querySelectorAll("a[href]")];
    const i = links.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); peekHead.focus(); return; }
    if (e.key !== "Tab" || i < 0) return;
    if (e.shiftKey && i === 0) { e.preventDefault(); peekHead.focus(); }
    else if (!e.shiftKey && i === links.length - 1) {
      e.preventDefault();
      const all = pageFocusables();
      const next = all[all.indexOf(peekHead) + 1];
      if (next) next.focus();
    }
  });
  list.addEventListener("mouseleave", () => { if (hoverMode.matches) hideSoon(); });

  // Touch / narrow screens: rows open inline with the real images (and video)
  const toggleRow = (row) => {
    const opening = !row.classList.contains("is-open");
    rows.forEach((r) => {
      if (r !== row && r.classList.contains("is-open")) {
        r.classList.remove("is-open");
        r.querySelector(".row__head").setAttribute("aria-expanded", "false");
        r.querySelectorAll("video").forEach((v) => v.pause());
      }
    });
    row.classList.toggle("is-open", opening);
    row.querySelector(".row__head").setAttribute("aria-expanded", String(opening));
    setActive(opening ? row : null);
    row.querySelectorAll("video").forEach((v) => {
      if (opening) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause();
    });
  };

  /* ---------- About: the portrait appears while About is in the middle of the screen ---------- */
  const about = document.querySelector(".about");
  const aboutMedia = about.querySelector(".about__media");
  let portraitOn = false;
  const setPortrait = (on) => {
    if (on === portraitOn) return;
    portraitOn = on;
    aboutMedia.classList.toggle("is-shown", on);   // plain fade, like the rest of the page
  };
  // Shown only while the middle of the About text is near the middle of the screen,
  // so it arrives a little late and leaves a little early
  const prose = about.querySelector(".prose");
  let checking = false;
  const checkPortrait = () => {
    checking = false;
    // Desktop: the middle of the text. Phones (portrait sits above the text): the portrait itself.
    const r = (hoverMode.matches ? prose : aboutMedia).getBoundingClientRect();
    setPortrait(Math.abs(r.top + r.height / 2 - innerHeight / 2) < innerHeight * 0.2);
  };
  addEventListener("scroll", () => { if (!checking) { checking = true; requestAnimationFrame(checkPortrait); } }, { passive: true });
  addEventListener("resize", checkPortrait);
  checkPortrait();

  /* The cursor nudges the Polaroid like a photo pushed across a desk: it slides the way
     the cursor moves, slows to a stop with friction and stays put (no spring back).
     A push off-centre turns it slightly. Resets out of sight once it has slid away. */
  if (!reduceMotion) {
    const s = { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 };
    const MAX = 12, MAXR = 2.5, FRICTION = 0.9;
    let raf = 0, lastPt = null, resetTimer = 0;
    // pushing further out meets more resistance, so it never runs off
    const give = (pos, push, max) => push * Math.max(0, 1 - (Math.sign(push) === Math.sign(pos) ? Math.abs(pos) / max : 0));
    const render = () => {
      aboutMedia.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
      aboutMedia.style.rotate = `${s.r.toFixed(3)}deg`;
    };
    const step = () => {
      s.vx *= FRICTION; s.vy *= FRICTION; s.vr *= FRICTION;
      s.x += give(s.x, s.vx, MAX);
      s.y += give(s.y, s.vy, MAX);
      s.r += give(s.r, s.vr, MAXR);
      render();
      raf = Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vr) > 0.005 ? requestAnimationFrame(step) : 0;
    };
    aboutMedia.addEventListener("pointerleave", () => { lastPt = null; });
    aboutMedia.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !aboutMedia.classList.contains("is-shown")) return;
      const pt = { x: e.clientX, y: e.clientY };
      if (!lastPt) { lastPt = pt; return; }
      const dx = Math.max(-30, Math.min(30, pt.x - lastPt.x));
      const dy = Math.max(-30, Math.min(30, pt.y - lastPt.y));
      lastPt = pt;
      const b = aboutMedia.getBoundingClientRect();
      const ox = (pt.x - (b.left + b.width / 2)) / b.width;   // -0.5..0.5 from the centre
      const oy = (pt.y - (b.top + b.height / 2)) / b.height;
      s.vx += dx * 0.012;
      s.vy += dy * 0.012;
      s.vr += (ox * dy - oy * dx) * 0.006;
      if (!raf) raf = requestAnimationFrame(step);
    });
    // once it has slid out of view, quietly put it back where it started
    new MutationObserver(() => {
      clearTimeout(resetTimer);
      if (aboutMedia.classList.contains("is-shown")) return;
      resetTimer = setTimeout(() => {
        Object.assign(s, { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 });
        aboutMedia.style.translate = aboutMedia.style.rotate = "";
      }, 1300);
    }).observe(aboutMedia, { attributes: true, attributeFilter: ["class"] });
  }

  // Reset cleanly when switching between hover and tap modes (e.g. resizing)
  hoverMode.addEventListener("change", () => {
    rows.forEach((r) => {
      r.classList.remove("is-open");
      r.querySelector(".row__head").setAttribute("aria-expanded", "false");
      r.querySelectorAll("video").forEach((v) => v.pause());
    });
    hidePeek();
  });

  /* ---------- Experience: carousel ----------
     Dots match the positions the row can actually reach (on a wide screen three cards
     may only have two), and every move is one eased glide rather than a snap. */
  const xpViewport = document.querySelector(".xp__viewport");
  const xpCards = [...document.querySelectorAll(".xp__card")];
  const xpDotsEl = document.querySelector(".xp__dots");
  let xpStops = [0];
  let xpAnim = 0;

  const xpMax = () => Math.max(0, xpViewport.scrollWidth - xpViewport.clientWidth);
  const xpNearest = (x) => xpStops.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(xpStops[best] - x) ? i : best), 0);

  const xpSetDot = (i) => [...xpDotsEl.children].forEach((d, j) => d.setAttribute("aria-current", String(i === j)));

  // Smooth, interruptible glide (easeOutCubic), independent of browser smooth-scroll quirks
  const xpGlide = (to) => {
    cancelAnimationFrame(xpAnim);
    const from = xpViewport.scrollLeft;
    const dist = to - from;
    if (Math.abs(dist) < 1) { xpViewport.classList.remove("is-moving"); return; }
    if (reduceMotion) { xpViewport.scrollLeft = to; return; }
    const dur = Math.min(700, 320 + Math.abs(dist) * 0.35);
    const t0 = performance.now();
    xpViewport.classList.add("is-moving"); // pauses native snapping while we animate
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      xpViewport.scrollLeft = from + dist * (1 - Math.pow(1 - k, 3));
      if (k < 1) xpAnim = requestAnimationFrame(step);
      else xpViewport.classList.remove("is-moving");
    };
    xpAnim = requestAnimationFrame(step);
  };
  const xpGo = (i) => { xpSetDot(i); xpGlide(xpStops[i]); };

  const xpBuild = () => {
    const pad = parseFloat(getComputedStyle(document.querySelector(".xp__track")).paddingLeft) || 0;
    const max = xpMax();
    // One stop per card, but any stop within half a card of the end merges into the end,
    // so a dot never produces a tiny, awkward nudge
    const half = (xpCards[0] ? xpCards[0].offsetWidth : 400) / 2;
    const stops = [];
    xpCards.forEach((c) => {
      const s = Math.max(0, c.offsetLeft - pad);
      if (s < max - half) stops.push(s);
    });
    if (max > 0 && !stops.includes(max)) stops.push(max);
    xpStops = stops.length ? stops : [0];
    xpDotsEl.innerHTML = "";
    if (xpStops.length > 1) {
      xpStops.forEach((_, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", `Go to position ${i + 1} of ${xpStops.length}`);
        b.addEventListener("click", () => xpGo(i));
        xpDotsEl.appendChild(b);
      });
    }
    xpSetDot(xpNearest(xpViewport.scrollLeft));
  };

  xpViewport.addEventListener("scroll", () => {
    if (!xpViewport.classList.contains("is-moving")) xpSetDot(xpNearest(xpViewport.scrollLeft));
  }, { passive: true });
  xpViewport.addEventListener("keydown", (e) => {
    const i = xpNearest(xpViewport.scrollLeft);
    if (e.key === "ArrowRight") { e.preventDefault(); xpGo(Math.min(xpStops.length - 1, i + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); xpGo(Math.max(0, i - 1)); }
  });

  // Click-and-drag with a mouse (touch and trackpads scroll natively with snapping)
  let drag = null;
  xpViewport.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    cancelAnimationFrame(xpAnim);
    drag = { x: e.clientX, left: xpViewport.scrollLeft, moved: false, lastX: e.clientX, lastT: performance.now(), v: 0 };
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 4) { drag.moved = true; xpViewport.classList.add("is-dragging", "is-moving"); }
    if (!drag.moved) return;
    const now = performance.now();
    drag.v = (e.clientX - drag.lastX) / Math.max(1, now - drag.lastT); // px per ms
    drag.lastX = e.clientX;
    drag.lastT = now;
    xpViewport.scrollLeft = drag.left - dx;
  });
  addEventListener("pointerup", () => {
    if (!drag) return;
    const { moved, v } = drag;
    drag = null;
    xpViewport.classList.remove("is-dragging");
    if (!moved) { xpViewport.classList.remove("is-moving"); return; }
    // A quick flick moves one position in that direction; otherwise settle on the nearest
    let i = xpNearest(xpViewport.scrollLeft);
    if (Math.abs(v) > 0.4) {
      const cur = xpViewport.scrollLeft;
      if (v < 0) i = xpStops.findIndex((s) => s > cur + 8); else i = xpStops.map((s) => s < cur - 8).lastIndexOf(true);
      if (i < 0) i = xpNearest(cur);
    }
    xpGo(i);
  });
  // Don't follow a link/selection after a drag
  xpViewport.addEventListener("click", (e) => { if (xpViewport.classList.contains("is-moving")) e.preventDefault(); }, true);

  addEventListener("resize", xpBuild);
  document.fonts && document.fonts.ready.then(xpBuild);
  xpBuild();

  /* ---------- Currently reading (reading.json is refreshed from Goodreads by a GitHub Action) ---------- */
  const reading = document.getElementById("reading");
  const readingList = document.getElementById("reading-list");
  const readingNow = document.getElementById("reading-now");

  // Books are shown, not linked
  const fillBook = (el, book) => {
    el.innerHTML = '<span class="reading__text"><span class="reading__title"></span><span class="reading__author"></span></span>';
    el.querySelector(".reading__title").textContent = book.title;
    el.querySelector(".reading__author").textContent = book.author;
    if (book.cover) {
      const img = document.createElement("img");
      img.src = book.cover;
      img.alt = "";
      img.loading = "lazy";
      el.appendChild(img);
    }
  };

  fetch("reading.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((data) => {
      const books = (data && data.books) || [];
      if (!books.length) return;
      fillBook(readingNow, books[0]);
      // Default state shows a faded "Currently reading"; the title swaps in on hover
      const swap = document.createElement("span");
      swap.className = "reading__swap";
      swap.innerHTML = '<span class="reading__default">Currently<br>reading</span>';
      swap.appendChild(readingNow.querySelector(".reading__text"));
      readingNow.prepend(swap);
      const rest = books.slice(1, 6);
      readingNow.setAttribute("aria-label", `Currently reading ${books[0].title} by ${books[0].author}${rest.length ? `. Show ${rest.length} more` : ""}`);
      if (!rest.length) { readingNow.disabled = true; readingNow.style.cursor = "default"; }
      rest.forEach((book, i) => {
        const li = document.createElement("li");
        li.className = "reading__book";
        li.style.setProperty("--i", i);
        li.style.setProperty("--n", rest.length);
        fillBook(li, book);
        readingList.appendChild(li);
      });
      reading.hidden = false;
    })
    .catch(() => {});

  const setReading = (open) => {
    reading.classList.toggle("is-open", open);
    readingNow.setAttribute("aria-expanded", String(open));
  };
  readingNow.addEventListener("click", (e) => { e.stopPropagation(); setReading(!reading.classList.contains("is-open")); });
  document.addEventListener("click", (e) => { if (!reading.contains(e.target)) setReading(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setReading(false); });
  /* ---------- Sticky nav: note when the top bar has stuck, so the time can step away ---------- */
  (() => {
    const bar = document.querySelector(".topbar");
    let ticking = false;
    const check = () => {
      ticking = false;
      const pad = parseFloat(getComputedStyle(bar).paddingTop) || 0;
      bar.classList.toggle("is-stuck", scrollY > pad - 16 + 4);
      // Phones and tablets: the bar slides away while scrolling down and returns on the way up
      const y = scrollY;
      const busy = bar.contains(document.activeElement) || bar.querySelector(".contact.is-open");
      if (hoverMode.matches || y < pad + 80 || busy) bar.classList.remove("is-hidden");
      else if (y > lastY + 4) bar.classList.add("is-hidden");
      else if (y < lastY - 4) bar.classList.remove("is-hidden");
      if (Math.abs(y - lastY) > 4) lastY = y;
    };
    let lastY = scrollY;
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
    addEventListener("resize", check);
    check();
  })();


  /* ---------- Nav: Contact dropdown (opens on hover; tap or click also toggles it for touch) ---------- */
  (() => {
    const wrap = document.querySelector(".contact");
    const btn = wrap.querySelector(".nav__contact");
    const set = (open) => {
      wrap.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
    };
    btn.addEventListener("click", (e) => { e.stopPropagation(); set(!wrap.classList.contains("is-open")); });
    wrap.addEventListener("mouseleave", () => set(false));
    document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) set(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && wrap.classList.contains("is-open")) { set(false); btn.focus(); }
    });
  })();



  /* ---------- Cursor follower (from melcasey.com) ---------- */
  (() => {
    if (!matchMedia("(any-pointer: fine)").matches || reduceMotion) return;
    const el = document.querySelector(".cursor");
    const dot = el && el.querySelector(".cursor__inner");
    if (!el || !dot) return;
    const EASE = 0.2, HALF = 25, SMALL = 6.25, LARGE = 25;
    const INTERACTIVE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), label[for], summary, [role="tab"]';
    const lerp = (a, b, t) => a + (b - a) * t;
    const mouse = { x: 0, y: 0 };
    const v = {
      x: { prev: 0, cur: 0, amt: EASE },
      y: { prev: 0, cur: 0, amt: EASE },
      r: { prev: SMALL, cur: SMALL, amt: EASE },
      o: { prev: 1, cur: 1, amt: EASE },
      reveal: { prev: 0, cur: 0, amt: 0.12 },   // fades in on first movement
    };
    let running = false;
    let mode = "none";
    const setMode = (m) => {
      mode = m;
      v.r.cur = m === "interactive" ? LARGE : SMALL;
      v.o.cur = m === "interactive" ? 0.2 : 1;
    };
    const tick = () => {
      v.x.cur = mouse.x - HALF;
      v.y.cur = mouse.y - HALF;
      for (const k in v) v[k].prev = lerp(v[k].prev, v[k].cur, v[k].amt);
      el.style.transform = `translate3d(${v.x.prev}px, ${v.y.prev}px, 0)`;
      dot.setAttribute("r", String(v.r.prev));
      dot.style.opacity = String(v.o.prev * v.reveal.prev);
      requestAnimationFrame(tick);
    };
    const first = (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      v.x.prev = v.x.cur = mouse.x - HALF;
      v.y.prev = v.y.cur = mouse.y - HALF;
      v.reveal.cur = 1;
      removeEventListener("mousemove", first);
      if (!running) { running = true; requestAnimationFrame(tick); }
    };
    addEventListener("mousemove", first);
    addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    document.addEventListener("mouseover", (e) => {
      const t = e.target instanceof Element && e.target.closest(INTERACTIVE);
      if (t && mode !== "interactive") setMode("interactive");
    });
    document.addEventListener("mouseout", (e) => {
      const to = e.relatedTarget instanceof Element && e.relatedTarget.closest(INTERACTIVE);
      if (!to && mode !== "none") setMode("none");
    });
    document.addEventListener("mouseleave", () => { el.style.visibility = "hidden"; });
    document.addEventListener("mouseenter", () => { el.style.visibility = ""; });
  })();

})();
