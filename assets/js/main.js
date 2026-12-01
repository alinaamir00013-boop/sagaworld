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

  /* Sticky audio player (9th addition): pin it just under the site header.
     The header is 70px on desktop, a two-row ~92px bar at <=1024px, and
     hidden in focus mode — so measure its real height instead of guessing.
     CSS carries a fallback top; this makes it exact. */
  var audioBar = document.querySelector(".audio-sticky");
  var siteHeader = document.querySelector(".site-header");
  function fitStickyAudio() {
    if (!audioBar || !siteHeader) return;
    audioBar.style.top = siteHeader.offsetHeight + "px";
  }
  if (audioBar) {
    fitStickyAudio();
    window.addEventListener("resize", fitStickyAudio);
  }

  /* Read-along (7th addition): highlight the spoken word in sync with the
     narration (gold, karaoke style) and auto-scroll to keep the current
     line visible. Pausing pauses the highlight; seeking jumps it.
     Only runs on stories that have word timings (.rw spans). */
  var storyAudio = document.getElementById("story-audio");
  var rwSpans = document.querySelectorAll(".story-body .rw");
  if (storyAudio && rwSpans.length) {
    var rwIdx = -1, rwCur = null;
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function rwFind(t) {
      var lo = 0, hi = rwSpans.length - 1, ans = -1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        var s = parseFloat(rwSpans[mid].dataset.s), e = parseFloat(rwSpans[mid].dataset.e);
        if (t < s) hi = mid - 1;
        else if (t >= e) lo = mid + 1;
        else { ans = mid; break; }
      }
      return ans;
    }
    function rwTick() {
      var i = rwFind(storyAudio.currentTime);
      if (i === rwIdx) return;
      if (rwCur) rwCur.classList.remove("rw-on");
      rwIdx = i;
      rwCur = i >= 0 ? rwSpans[i] : null;
      if (!rwCur) return;
      rwCur.classList.add("rw-on");
      if (storyAudio.paused) return; /* pause freezes highlight + scroll */
      var p = rwCur.closest("p");
      if (!p) return;
      var r = p.getBoundingClientRect();
      var headH = siteHeader ? siteHeader.offsetHeight : 0;
      var barH = audioBar ? audioBar.offsetHeight : 0;
      if (r.top < headH + barH + 12 || r.bottom > window.innerHeight - 12) {
        p.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      }
    }
    /* Sync accuracy (2026-12-01): timeupdate fires only ~4x/second, which
       can lag a ~300ms word — so drive the highlight from
       requestAnimationFrame (~60fps) while playing, with timeupdate as a
       fallback (rAF throttles in background tabs). Exactly one word is
       ever highlighted: rwFind returns the single word whose [start,end)
       contains currentTime, and the previous word is cleared first. */
    var rwRaf = null;
    function rwLoop() {
      rwTick();
      if (!storyAudio.paused && !storyAudio.ended) {
        rwRaf = requestAnimationFrame(rwLoop);
      } else {
        rwRaf = null;
      }
    }
    storyAudio.addEventListener("timeupdate", rwTick);
    storyAudio.addEventListener("seeked", rwTick);
    storyAudio.addEventListener("play", function () {
      rwTick();
      if (!rwRaf) rwRaf = requestAnimationFrame(rwLoop);
    });
    storyAudio.addEventListener("pause", function () {
      if (rwRaf) { cancelAnimationFrame(rwRaf); rwRaf = null; }
    });
    storyAudio.addEventListener("ended", function () {
      if (rwRaf) { cancelAnimationFrame(rwRaf); rwRaf = null; }
      if (rwCur) { rwCur.classList.remove("rw-on"); rwCur = null; rwIdx = -1; }
    });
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
    fitStickyAudio(); /* header hides/shows, so the player offset changes */
  });

  /* Auto-translate: read the story in the visitor's browser language.
     Source language comes from <html lang>. The official Google Translate
     widget in the header translates in place; first visits auto-translate
     once via a googtrans cookie + reload. */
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
  /* First visit: translate automatically to the visitor's browser language */
  if (!readGoogtrans()) {
    var bl = (navigator.language || navigator.userLanguage || "en").split("-")[0];
    if (bl === "zh") bl = "zh-CN";
    if (langSupported(bl) && bl !== srcLang) {
      writeGoogtrans("/" + srcLang + "/" + bl);
      location.reload();
    }
  }
  /* Web Share API (story pages) — falls back to copy link */
  document.querySelectorAll("[data-share]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var url = btn.getAttribute("data-share-url");
      var title = btn.getAttribute("data-share-title") || document.title;
      if (navigator.share) {
        navigator.share({ title: title, text: title, url: url }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          btn.textContent = "Link copied";
          setTimeout(function () { btn.textContent = "Share"; }, 2200);
        }, function () {});
      }
    });
  });

  /* Surprise me — open a random story */
  document.querySelectorAll("[data-surprise]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var urls = window.SAGA_RANDOM_URLS || [];
      if (urls.length) {
        window.location.href = urls[Math.floor(Math.random() * urls.length)];
      }
    });
  });

  /* Finder — 3-question story matcher */
  var finder = document.getElementById("finder");
  if (finder && window.SAGA_FINDER_DATA) {
    var fData = window.SAGA_FINDER_DATA;
    var fAnswers = {};
    var fSteps = finder.querySelectorAll(".finder-step");
    var fResult = document.getElementById("finder-result");
    function fShowStep(n) {
      fSteps.forEach(function (el, i) { el.style.display = i === n ? "" : "none"; });
      if (fResult) fResult.style.display = "none";
    }
    function fScore(st) {
      var sc = 0;
      var whoMap = {
        family: ["Family Betrayal", "Hidden Wealth", "Native American's", "Native Stories"],
        partner: ["Family Betrayal"],
        boss: ["Justice Served"],
        friend: ["Family Betrayal", "Justice Served"],
        stranger: ["Justice Served", "Judge Stories"]
      };
      var whatMap = {
        money: ["money", "inheritance", "stole", "forged", "deeds", "bank"],
        lies: ["lies", "framed", "forged", "accused", "signature"],
        house: ["house", "home", "deed", "land"],
        job: ["boss", "job", "work", "fired", "signature"],
        talent: ["talent", "sang", "music", "painted", "voice"]
      };
      var endMap = {
        justice: ["Justice Served", "Judge Stories"],
        quiet: ["Hidden Wealth", "Talent Stories", "Native Stories"],
        fresh: ["American's Got Talent", "Talent Stories", "Spanish Stories"]
      };
      if ((whoMap[fAnswers.who] || []).indexOf(st.category) !== -1) sc += 2;
      var hay = (st.tags.join(" ") + " " + st.title + " " + st.excerpt).toLowerCase();
      (whatMap[fAnswers.what] || []).forEach(function (k) { if (hay.indexOf(k) !== -1) sc += 1; });
      if ((endMap[fAnswers.end] || []).indexOf(st.category) !== -1) sc += 1;
      return sc;
    }
    function fShowResult() {
      var best = null, bestScore = -1;
      fData.forEach(function (st) {
        var sc = fScore(st);
        if (sc > bestScore) { bestScore = sc; best = st; }
      });
      if (!best) best = fData[0];
      fSteps.forEach(function (el) { el.style.display = "none"; });
      if (fResult) {
        fResult.style.display = "";
        var t = fResult.querySelector(".finder-title");
        var e = fResult.querySelector(".finder-excerpt");
        var a = fResult.querySelector(".finder-link");
        var fl = fResult.querySelector(".finder-fig-link");
        var im = fResult.querySelector(".finder-img");
        if (t) t.textContent = best.title;
        if (e) e.textContent = best.excerpt;
        if (a) a.href = best.url;
        if (fl) fl.href = best.url;
        if (im) { im.src = best.thumb; im.alt = best.title; }
      }
    }
    finder.querySelectorAll("[data-q]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        fAnswers[btn.getAttribute("data-q")] = btn.getAttribute("data-val");
        var next = parseInt(btn.getAttribute("data-next"), 10);
        if (isNaN(next)) { fShowResult(); } else { fShowStep(next); }
      });
    });
    finder.querySelectorAll("[data-back]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        fShowStep(parseInt(btn.getAttribute("data-back"), 10));
      });
    });
    var againBtn = document.getElementById("finder-again");
    if (againBtn) againBtn.addEventListener("click", function () { fAnswers = {}; fShowStep(0); });
    fShowStep(0);
  }

  /* Live client-side search — search page AND homepage bar.
     Searches title, category/type, protagonist, setting, excerpt and tags.
     Every word typed must match somewhere in the story's fields. */
  function bindLiveSearch(pageId, inputId, outId, noteId, hint) {
    var page = document.getElementById(pageId);
    if (!page || !window.SAGA_SEARCH_INDEX) return;
    var sIdx = window.SAGA_SEARCH_INDEX;
    var sInput = document.getElementById(inputId);
    var sOut = document.getElementById(outId);
    var sNote = document.getElementById(noteId);
    function escHtml(x) {
      return String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function sRender(q) {
      q = (q || "").trim().toLowerCase();
      if (!q) {
        sOut.innerHTML = "";
        if (sNote) sNote.textContent = hint + " — " + sIdx.length + " stories to search.";
        return;
      }
      var hits = sIdx.filter(function (st) {
        var hay = (st.title + " " + st.excerpt + " " + st.tags.join(" ") + " " + st.protagonist + " " + st.setting + " " + st.category).toLowerCase();
        return q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
      });
      if (sNote) sNote.textContent = hits.length + (hits.length === 1 ? " story found" : " stories found");
      if (hits.length === 0) {
        sOut.innerHTML = '<div class="search-empty"><h3>No stories match &ldquo;' + escHtml(q) + '&rdquo;</h3><p>Try a different title, story type, person or place — or <a href="index.html">browse all categories</a>.</p></div>';
        return;
      }
      sOut.innerHTML = hits.map(function (st) {
        return '<article class="card"><a class="card-fig" href="' + escHtml(st.url) + '"><img src="' + escHtml(st.thumb) + '" alt="" loading="lazy" width="1280" height="720"></a><div class="card-body"><span class="cat-chip">' + escHtml(st.category) + '</span><h3><a href="' + escHtml(st.url) + '">' + escHtml(st.title) + '</a></h3><p class="ex">' + escHtml(st.excerpt) + '</p><div class="card-meta"><span>' + st.read_minutes + ' min read</span></div><a class="read-link" href="' + escHtml(st.url) + '">Read the story &rarr;</a></div></article>';
      }).join("");
    }
    if (sInput) sInput.addEventListener("input", function () { sRender(sInput.value); });
    sRender("");
  }
  bindLiveSearch("search-page", "search-page-input", "search-results", "search-count", "Type a name, a place, or a word from a story");
  bindLiveSearch("home-search", "home-search-input", "home-search-results", "home-search-count", "Search by title, type, person or place");
})();

/* Official Google Translate widget (the dropdown big sites use). */
function googleTranslateElementInit() {
  var src = document.documentElement.getAttribute("lang") || "en";
  new google.translate.TranslateElement({
    pageLanguage: src,
    includedLanguages: "en,ur,hi,es,fr,ar,pt,de,it,tr,id,bn,pa,ru,zh-CN,ja,ko,nl,pl",
    layout: google.translate.TranslateElement.InlineLayout.SIMPLE,
    autoDisplay: false
  }, "google_translate_element");
}
