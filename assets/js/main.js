/* SagaWorld — vanilla JS: filters, search, mobile menu, progress bar, copy link. */
(function () {
  "use strict";

  /* Reveal-on-scroll animations (progressive enhancement) */
  document.documentElement.classList.add("js");
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("visible"); });
  }

  /* Mobile menu */
  var menuBtn = document.querySelector(".menu-btn");
  var nav = document.querySelector(".main-nav");
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.textContent = open ? "Close \u00d7" : "Menu \u2630";
    });
  }

  /* Category filter + live search (homepage grid) */
  var grid = document.getElementById("story-grid");
  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));
    var filterBtns = document.querySelectorAll(".chip-btn[data-filter]");
    var searchInput = document.getElementById("search-input");
    var countNote = document.getElementById("count-note");
    var noResults = document.getElementById("no-results");
    var activeCat = "All";

    function applyFilters() {
      var q = searchInput ? searchInput.value.trim().toLowerCase() : "";
      var shown = 0;
      cards.forEach(function (card) {
        var cat = card.getAttribute("data-category") || "";
        var hay = (card.getAttribute("data-search") || "").toLowerCase();
        var catOk = activeCat === "All" || cat === activeCat;
        var qOk = !q || hay.indexOf(q) !== -1;
        var show = catOk && qOk;
        card.classList.toggle("hidden-card", !show);
        if (show) shown++;
      });
      if (countNote) {
        countNote.textContent = shown === cards.length
          ? "Showing all " + cards.length + " stories"
          : "Showing " + shown + " of " + cards.length + " stories";
      }
      if (noResults) {
        noResults.classList.toggle("show", shown === 0);
        if (shown === 0) {
          var h = noResults.querySelector("h3");
          var p = noResults.querySelector("p");
          if (q) {
            if (h) h.textContent = "No stories match that search";
            if (p) p.textContent = "Try a different title, person or place — or clear the search to see all stories.";
          } else {
            if (h) h.textContent = "No stories in " + activeCat + " yet";
            if (p) p.textContent = "New stories are added regularly — check back soon!";
          }
        }
      }
    }

    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        filterBtns.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        activeCat = btn.getAttribute("data-filter");
        applyFilters();
      });
    });

    /* Category tiles: jump to a category's stories (most-viewed first) */
    document.querySelectorAll(".cat-tile[data-cat]").forEach(function (tile) {
      tile.addEventListener("click", function (e) {
        e.preventDefault();
        var cat = tile.getAttribute("data-cat");
        var btn = document.querySelector('.chip-btn[data-filter="' + cat + '"]');
        if (btn) btn.click();
        var sec = document.getElementById("stories");
        if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    if (searchInput) searchInput.addEventListener("input", applyFilters);
  }

  /* Reading progress bar (story pages) */
  var bar = document.getElementById("progress-bar");
  if (bar) {
    var onScroll = function () {
      var doc = document.documentElement;
      var total = doc.scrollHeight - doc.clientHeight;
      var pct = total > 0 ? (doc.scrollTop / total) * 100 : 0;
      bar.style.width = pct + "%";
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* Copy link share button */
  document.querySelectorAll("[data-copy-link]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var url = btn.getAttribute("data-copy-link");
      var done = function () {
        btn.classList.add("copied");
        btn.textContent = "Link copied ✓";
        setTimeout(function () {
          btn.classList.remove("copied");
          btn.textContent = "Copy link";
        }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { fallbackCopy(url); done(); });
      } else {
        fallbackCopy(url);
        done();
      }
      function fallbackCopy(text) {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  });
  /* Reader tools: font size + focus mode (story pages) */
  var fsStep = 1; /* 0 small, 1 default, 2 large */
  function applyFs() {
    document.body.classList.toggle("fs-sm", fsStep === 0);
    document.body.classList.toggle("fs-lg", fsStep === 2);
  }
  var fsDown = document.getElementById("fs-down");
  var fsUp = document.getElementById("fs-up");
  if (fsDown) fsDown.addEventListener("click", function () { fsStep = Math.max(0, fsStep - 1); applyFs(); });
  if (fsUp) fsUp.addEventListener("click", function () { fsStep = Math.min(2, fsStep + 1); applyFs(); });
  var focusBtn = document.getElementById("focus-btn");
  if (focusBtn) focusBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("focus-mode");
    focusBtn.setAttribute("aria-pressed", on ? "true" : "false");
    focusBtn.textContent = on ? "Exit focus" : "Focus mode";
    if (on) window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* Auto-translate: read the story in the visitor's browser language.
     Source language comes from <html lang>; the Language select and the
     first-visit auto-detect both set a googtrans cookie and reload. */
  var LANGS = [
    ["en", "English"], ["ur", "Urdu"], ["hi", "Hindi"], ["es", "Español"],
    ["fr", "Français"], ["ar", "العربية"], ["pt", "Português"], ["de", "Deutsch"],
    ["it", "Italiano"], ["tr", "Türkçe"], ["id", "Bahasa Indonesia"], ["bn", "বাংলা"],
    ["pa", "ਪੰਜਾਬੀ"], ["ru", "Русский"], ["zh-CN", "中文 (简体)"], ["ja", "日本語"],
    ["ko", "한국어"], ["nl", "Nederlands"], ["pl", "Polski"]
  ];
  var srcLang = (document.documentElement.getAttribute("lang") || "en").split("-")[0];
  function readGoogtrans() {
    var m = document.cookie.match(/(?:^|;)\s*googtrans=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function writeGoogtrans(val) {
    document.cookie = "googtrans=" + encodeURIComponent(val) + "; path=/";
  }
  function langSupported(code) {
    return LANGS.some(function (l) { return l[0] === code; });
  }
  var langSel = document.getElementById("lang-select");
  if (langSel) {
    LANGS.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l[0]; o.textContent = l[1];
      langSel.appendChild(o);
    });
    var cur = readGoogtrans();
    var curTarget = "";
    if (cur) { var parts = cur.split("/"); curTarget = parts[2] || ""; }
    langSel.value = curTarget || srcLang;
    langSel.addEventListener("change", function () {
      var target = langSel.value;
      writeGoogtrans("/" + srcLang + "/" + target);
      location.reload();
    });
    /* First visit: translate automatically to the browser language */
    if (!cur) {
      var bl = (navigator.language || navigator.userLanguage || "en").split("-")[0];
      if (bl === "zh") bl = "zh-CN";
      if (langSupported(bl) && bl !== srcLang) {
        writeGoogtrans("/" + srcLang + "/" + bl);
        location.reload();
      }
    }
  }
})();

/* Google Translate widget (hidden — the Language select above drives it) */
function googleTranslateElementInit() {
  var src = document.documentElement.getAttribute("lang") || "en";
  new google.translate.TranslateElement({ pageLanguage: src, autoDisplay: false }, "google_translate_element");
}
