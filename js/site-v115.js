/* AM\CodeCraft — behaviour
   Theme switching, disclosures, service accordions, flip cards,
   hero rotator, scroll spy and reveal-on-scroll. No dependencies. */

(function () {
  "use strict";

  var root = document.documentElement;
  var STORE_KEY = "amcc-theme";

  /* ---------------- theme ---------------- */

  function systemPrefersDark() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function applyTheme(theme, persist) {
    /* Chrome keeps stale computed colours on elements that transition a
       property fed by a custom property. Kill transitions for one frame so
       the new token values are painted immediately. */
    root.classList.add("theme-switching");
    root.setAttribute("data-bs-theme", theme);
    root.style.colorScheme = theme;
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      var dark = theme === "dark";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    }
    if (persist) {
      try { localStorage.setItem(STORE_KEY, theme); } catch (e) {}
    }
    // force a style recalculation, then restore transitions
    void document.body.offsetHeight;
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        root.classList.remove("theme-switching");
      });
    });
  }

  function initTheme() {
    var stored = null;
    try { stored = localStorage.getItem(STORE_KEY); } catch (e) {}
    applyTheme(stored || (systemPrefersDark() ? "dark" : "light"), false);

    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.addEventListener("click", function () {
        applyTheme(root.getAttribute("data-bs-theme") === "dark" ? "light" : "dark", true);
      });
    }

    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function (e) {
        var saved = null;
        try { saved = localStorage.getItem(STORE_KEY); } catch (err) {}
        if (!saved) applyTheme(e.matches ? "dark" : "light", false);
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
    }
  }

  /* ---------------- disclosures ---------------- */

  function initDisclosures() {
    document.querySelectorAll(".disclosure").forEach(function (btn) {
      var target = document.getElementById(btn.getAttribute("aria-controls"));
      if (!target) return;
      btn.addEventListener("click", function () {
        var open = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", open ? "false" : "true");
        target.hidden = open;
      });
    });
  }

  /* ---------------- service cards ---------------- */

  function initServices() {
    document.querySelectorAll(".service > button").forEach(function (btn) {
      var card = btn.parentElement;
      var sign = btn.querySelector(".sign");
      btn.addEventListener("click", function () {
        var open = card.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        if (sign) sign.textContent = open ? "\u2212" : "+";
      });
    });
  }

  /* ---------------- section-aware nav ---------------- */

  function initNavSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll("#navmenu .nav-link"));
    var pairs = links.map(function (a) {
      var href = a.getAttribute("href") || "";
      var hash = href.indexOf("#") > -1 ? "#" + href.split("#")[1] : "";
      return { link: a, section: hash ? document.querySelector(hash) : null };
    }).filter(function (p) { return p.section; });

    if (!pairs.length) return;

    var ticking = false;
    var landing = 140;

    /* an anchor jump parks the target `scroll-padding-top + scroll-margin-top` below the
       viewport top; a threshold below that keeps the previous item lit after every click */
    function measureLanding() {
      var pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      /* the first section usually has no scroll-margin, so take the largest one in the menu */
      var margin = 0;
      pairs.forEach(function (p) {
        var m = parseFloat(getComputedStyle(p.section).scrollMarginTop) || 0;
        if (m > margin) margin = m;
      });
      landing = pad + margin + 12;
    }

    function scrollPos() {
      return Math.max(window.pageYOffset || 0,
                      document.documentElement.scrollTop || 0,
                      document.body.scrollTop || 0);
    }

    function update() {
      ticking = false;
      var y = scrollPos();
      var current = pairs[0];
      pairs.forEach(function (p) {
        if (p.section.getBoundingClientRect().top <= landing) current = p;
      });
      // at the very bottom, the last section wins even if it is short
      var docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      if (window.innerHeight + y >= docH - 2) {
        current = pairs[pairs.length - 1];
      }
      pairs.forEach(function (p) {
        var on = p === current;
        p.link.classList.toggle("active", on);
        if (on) { p.link.setAttribute("aria-current", "true"); }
        else { p.link.removeAttribute("aria-current"); }
      });
    }

    function onScroll() {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }

    [window, document, document.body].forEach(function (target) {
      if (target) target.addEventListener("scroll", onScroll, { passive: true });
    });
    window.addEventListener("resize", function () { measureLanding(); onScroll(); });
    /* on a phone the menu covers the page it just scrolled to: close it on every pick */
    var menu = document.getElementById("navmenu");
    if (menu && window.bootstrap && bootstrap.Collapse) {
      links.forEach(function (a) {
        a.addEventListener("click", function () {
          if (menu.classList.contains("show")) {
            bootstrap.Collapse.getOrCreateInstance(menu, { toggle: false }).hide();
          }
        });
      });
    }

    measureLanding();
    update();
  }

  /* ---------------- carousel autoplay ---------------- */

  function initCarouselAutoplay() {
    var el = document.getElementById("projects-carousel");
    if (!el || !window.bootstrap || !bootstrap.Carousel) return;

    var carousel = bootstrap.Carousel.getOrCreateInstance(el);
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Bootstrap restarts the cycle after any control click when ride === "carousel".
    // We drive it ourselves so prev can stop it and only next brings it back.
    carousel._config.ride = false;

    function sync() {
      if (reduced.matches) { carousel.pause(); }
      else { carousel.cycle(); }
    }

    sync();
    if (reduced.addEventListener) { reduced.addEventListener("change", sync); }
    else if (reduced.addListener) { reduced.addListener(sync); }

    // prev stops the rotation until the user asks for it again with next
    var prev = el.querySelector(".carousel-control-prev");
    var next = el.querySelector(".carousel-control-next");

    if (prev) {
      prev.addEventListener("click", function () { carousel.pause(); });
    }

    if (next) {
      next.addEventListener("click", function () {
        if (!reduced.matches) { carousel.cycle(); }
      });
    }

    // the dots are a labelled navigation region: keep aria-current on the active one
    var dots = Array.prototype.slice.call(el.querySelectorAll('.carousel-indicators [data-bs-target]'));

    function syncDots() {
      dots.forEach(function (d) {
        if (d.classList.contains("active")) { d.setAttribute("aria-current", "true"); }
        else { d.removeAttribute("aria-current"); }
      });
    }

    if (dots.length) {
      el.addEventListener("slid.bs.carousel", syncDots);
      syncDots();

      var group = dots[0].parentElement;
      group.addEventListener("keydown", function (e) {
        var i = dots.indexOf(document.activeElement);
        if (i < 0) return;
        var target = null;
        if (e.key === "ArrowRight") target = (i + 1) % dots.length;
        else if (e.key === "ArrowLeft") target = (i - 1 + dots.length) % dots.length;
        else if (e.key === "Home") target = 0;
        else if (e.key === "End") target = dots.length - 1;
        if (target === null) return;
        e.preventDefault();
        dots[target].focus();
        dots[target].click();
      });
    }
  }

  /* ---------------- flip cards ---------------- */

  function initFlipCards() {
    document.querySelectorAll(".flip").forEach(function (card) {
      var back = card.querySelector(".flip-back");

      function toggle() {
        var open = card.getAttribute("aria-pressed") === "true";
        card.setAttribute("aria-pressed", open ? "false" : "true");
        if (back) { back.setAttribute("aria-hidden", open ? "true" : "false"); }
      }
      card.addEventListener("click", toggle);
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      });
    });
  }

  /* ---------------- hero typewriter ---------------- */

  function initRotator() {
    var el = document.getElementById("rotator-text");
    if (!el) return;

    var phrases = [
      "Customer satisfaction first",
      "Mobile first development",
      "Bullet proof CSS styling",
      "Legacy support",
      "Supporting major web browsers",
      "Front/Backend solutions"
    ];

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = phrases[0];
      return;
    }

    var TYPE = 55, ERASE = 26, HOLD = 1700, GAP = 320;
    var phrase = 0, chars = 0, erasing = false;

    function step() {
      var text = phrases[phrase];
      chars += erasing ? -1 : 1;
      el.textContent = text.slice(0, chars);

      if (!erasing && chars === text.length) {
        erasing = true;
        setTimeout(step, HOLD);
        return;
      }
      if (erasing && chars === 0) {
        erasing = false;
        phrase = (phrase + 1) % phrases.length;
        setTimeout(step, GAP);
        return;
      }
      setTimeout(step, erasing ? ERASE : TYPE);
    }

    el.textContent = "";
    step();
  }

  /* ---------------- scroll spy ---------------- */

  /* ---------------- reveal ---------------- */

  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    // hard fallback: after 700ms nothing is allowed to stay hidden
    setTimeout(function () {
      document.querySelectorAll(".reveal").forEach(function (el) {
        el.classList.add("is-visible");
      });
    }, 700);
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    items.forEach(function (el) { obs.observe(el); });
  }

  /* ---------------- boot ---------------- */

  function boot() {
    initTheme();
    initDisclosures();
    initServices();
    initNavSpy();
    initCarouselAutoplay();
    initFlipCards();
    initRotator();
    initReveal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
