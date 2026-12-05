/* SagaWorld — vanilla JS: filters, search, mobile menu, progress bar, copy link. */
(function () {
  "use strict";

  /* Popunder-safe story links: the popunder ad opens on the first tap
     (that is how it works — the ad tab opens and the story does not
     load yet). After that first tap, a SINGLE tap on a story must open
     it — without this, the user has to double-tap. So: remember that a
     tap already happened (session-wide), and from the second tap on,
     force the story navigation ourselves. The ad still opens per the
     popunder's own schedule. */
  var popFired = false;
  try { popFired = sessionStorage.getItem("saga_pop_fired") === "1"; } catch (e) {}
  document.addEventListener("click", function (e) {
    if (popFired) {
      var t = e.target;
      var a = (t && t.closest) ? t.closest("a") : null;
      if (a && a.href && a.target !== "_blank") {
        var u = null;
        try { u = new URL(a.href, location.href); } catch (err) {}
        if (u && u.origin === location.origin &&
            u.pathname.indexOf("/stories/") === 0 &&
            u.pathname.slice(-5) === ".html") {
          window.location.href = u.href;
        }
      }
    }
    setTimeout(function () {
      popFired = true;
      try { sessionStorage.setItem("saga_pop_fired", "1"); } catch (err) {}
    }, 0);
  }, true);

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
  var toolsRow = document.querySelector(".read-tools");
  function fitStickyAudio() {
    if (!audioBar || !siteHeader) return;
    audioBar.style.top = siteHeader.offsetHeight + "px";
  }
  /* v9.4: the tools row sticks right under the player while audio plays —
     measure both heights instead of guessing (same pattern as the player). */
  function fitStickyTools() {
    if (!toolsRow || !audioBar || !siteHeader) return;
    toolsRow.style.top = (siteHeader.offsetHeight + audioBar.offsetHeight) + "px";
  }
  if (audioBar) {
    fitStickyAudio();
    fitStickyTools();
    window.addEventListener("resize", fitStickyAudio);
    window.addEventListener("resize", fitStickyTools);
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

  /* Screen Wake Lock (user order 2026-12-04): keep the phone screen awake
     while a story's audio is playing, so the screen never turns off
     mid-story. Uses the Screen Wake Lock API (Chrome/Edge/Samsung
     Internet on Android, Safari 16.4+ on iOS); browsers without it
     simply skip it and the audio still plays. The lock is requested
     from the play event (a user gesture), released on pause/end, and
     re-requested when the tab becomes visible again while playing
     (the system drops the lock whenever the page is hidden). */
  if (storyAudio && "wakeLock" in navigator) {
    var wakeSentinel = null;
    function wakeAcquire() {
      if (wakeSentinel || storyAudio.paused || storyAudio.ended) return;
      navigator.wakeLock.request("screen").then(function (s) {
        wakeSentinel = s;
        s.addEventListener("release", function () { wakeSentinel = null; });
      }).catch(function () { /* unsupported or not allowed — audio still plays */ });
    }
    function wakeRelease() {
      if (wakeSentinel) {
        wakeSentinel.release().catch(function () {});
        wakeSentinel = null;
      }
    }
    storyAudio.addEventListener("play", wakeAcquire);
    storyAudio.addEventListener("pause", wakeRelease);
    storyAudio.addEventListener("ended", wakeRelease);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") wakeAcquire();
    });
  }

  /* Premium custom player (v9.2, user order 2026-12-01): custom controls
     for #story-audio — play/pause, +/-15s skip, seek bar with buffered
     display, speed cycle, sleep timer, mute. Gold-on-dark, matching the
     site palette. The read-along sync above keeps working: it listens to
     the same <audio> element. */
  if (storyAudio && audioBar) {
    var apPlayBtn = document.getElementById("ap-play");
    var apBackBtn = document.getElementById("ap-back");
    var apFwdBtn = document.getElementById("ap-fwd");
    var apProg = document.getElementById("ap-progress");
    var apPlayed = document.getElementById("ap-played");
    var apBuffered = document.getElementById("ap-buffered");
    var apKnob = document.getElementById("ap-knob");
    var apCur = document.getElementById("ap-cur");
    var apDur = document.getElementById("ap-dur");
    var apSpeedBtn = document.getElementById("ap-speed");
    var apSleepBtn = document.getElementById("ap-sleep");
    var apMuteBtn = document.getElementById("ap-mute");
    function apFmt(t) {
      if (!isFinite(t) || t == null) return "0:00";
      t = Math.max(0, Math.floor(t));
      var m = Math.floor(t / 60), s = t % 60;
      return m + ":" + (s < 10 ? "0" : "") + s;
    }
    function apSync() {
      var d = storyAudio.duration || 0, c = storyAudio.currentTime || 0;
      var pct = d > 0 ? (c / d) * 100 : 0;
      apPlayed.style.width = pct + "%";
      apKnob.style.left = pct + "%";
      apCur.textContent = apFmt(c);
      apDur.textContent = apFmt(d);
      apProg.setAttribute("aria-valuenow", String(Math.round(pct)));
      if (storyAudio.buffered && storyAudio.buffered.length && d > 0) {
        var b = storyAudio.buffered.end(storyAudio.buffered.length - 1);
        apBuffered.style.width = Math.min(100, (b / d) * 100) + "%";
      }
    }
    function apSetPlaying() {
      var playing = !storyAudio.paused && !storyAudio.ended;
      fitStickyTools(); /* exact row offset before it sticks */
      audioBar.classList.toggle("playing", playing);
      document.body.classList.toggle("audio-playing", playing);
      apPlayBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
    }
    apPlayBtn.addEventListener("click", function () {
      if (storyAudio.paused) { storyAudio.play(); } else { storyAudio.pause(); }
    });
    apBackBtn.addEventListener("click", function () {
      storyAudio.currentTime = Math.max(0, storyAudio.currentTime - 15);
    });
    apFwdBtn.addEventListener("click", function () {
      var d = storyAudio.duration || 0;
      storyAudio.currentTime = Math.min(d, storyAudio.currentTime + 15);
    });
    function apSeekFromEvent(e) {
      var r = apProg.getBoundingClientRect();
      var x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
      var f = Math.min(1, Math.max(0, x / r.width));
      if (storyAudio.duration) storyAudio.currentTime = f * storyAudio.duration;
    }
    var apDragging = false;
    apProg.addEventListener("pointerdown", function (e) {
      apDragging = true; apProg.setPointerCapture(e.pointerId); apSeekFromEvent(e);
    });
    apProg.addEventListener("pointermove", function (e) {
      if (apDragging) apSeekFromEvent(e);
    });
    apProg.addEventListener("pointerup", function () { apDragging = false; });
    apProg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { storyAudio.currentTime = Math.max(0, storyAudio.currentTime - 5); e.preventDefault(); }
      if (e.key === "ArrowRight") { var d = storyAudio.duration || 0; storyAudio.currentTime = Math.min(d, storyAudio.currentTime + 5); e.preventDefault(); }
    });
    var apSpeeds = [1, 1.25, 1.5, 2, 0.75], apSpeedIdx = 0;
    apSpeedBtn.addEventListener("click", function () {
      apSpeedIdx = (apSpeedIdx + 1) % apSpeeds.length;
      storyAudio.playbackRate = apSpeeds[apSpeedIdx];
      apSpeedBtn.textContent = apSpeeds[apSpeedIdx] + "\u00d7";
      apSpeedBtn.classList.toggle("on", apSpeeds[apSpeedIdx] !== 1);
    });
    var apSleepSet = 0, apSleepLeft = 0, apSleepTick = null;
    function apSleepReset() {
      if (apSleepTick) { clearInterval(apSleepTick); apSleepTick = null; }
      apSleepSet = 0; apSleepLeft = 0;
      apSleepBtn.textContent = "Sleep";
      apSleepBtn.classList.remove("on");
    }
    apSleepBtn.addEventListener("click", function () {
      var opts = [0, 15, 30, 60];
      var next = opts[(opts.indexOf(apSleepSet) + 1) % opts.length];
      apSleepReset();
      if (!next) return;
      apSleepSet = next; apSleepLeft = next * 60;
      apSleepBtn.textContent = next + ":00";
      apSleepBtn.classList.add("on");
      apSleepTick = setInterval(function () {
        apSleepLeft -= 1;
        if (apSleepLeft <= 0) {
          apSleepReset();
          storyAudio.pause();
          return;
        }
        var m = Math.floor(apSleepLeft / 60), s = apSleepLeft % 60;
        apSleepBtn.textContent = m + ":" + (s < 10 ? "0" : "") + s;
      }, 1000);
    });
    apMuteBtn.addEventListener("click", function () {
      storyAudio.muted = !storyAudio.muted;
      audioBar.classList.toggle("muted", storyAudio.muted);
    });
    storyAudio.addEventListener("timeupdate", apSync);
    storyAudio.addEventListener("loadedmetadata", apSync);
    storyAudio.addEventListener("progress", apSync);
    storyAudio.addEventListener("seeked", apSync);
    storyAudio.addEventListener("play", apSetPlaying);
    storyAudio.addEventListener("pause", apSetPlaying);
    storyAudio.addEventListener("ended", function () {
      apSetPlaying();
      apSleepReset();
    });
    apSync();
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
    fitStickyTools(); /* tools row offset changes with it */
  });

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
        family: ["Family Betrayal", "Hidden Wealth", "Native American's"],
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
        quiet: ["Hidden Wealth"],
        fresh: ["American's Got Talent", "Spanish Stories"]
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
  function bindLiveSearch(pageId, inputId, outId, noteId) {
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
        if (sNote) sNote.textContent = sIdx.length + " stories to search.";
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
  bindLiveSearch("search-page", "search-page-input", "search-results", "search-count");
  bindLiveSearch("home-search", "home-search-input", "home-search-results", "home-search-count");
})();

/* ---------- SagaWorld Follow (Web Push) ---------- */
/* PUSH_WORKER_URL + PUSH_VAPID_PUBLIC_KEY are replaced by generate.py from
   push/config.json (public key only). If the Worker URL is still the
   placeholder, Follow works as in-site-only follow (localStorage) and push
   activates once the Worker URL is set in push/config.json and the site is
   regenerated. No follower count is ever shown anywhere. */
(function () {
  var PUSH_WORKER_URL = "https://sagaworld-push.blovedapp100.workers.dev";
  var PUSH_VAPID_PUBLIC_KEY = "BNgU7XGMlfaRP9QlpCLKnljlDhlIXJ-tjd3gbDSXqanvVqziCxzfLQKvbfAH33Cn4Uki_wnTCiM69kUVQETEZbs";
  var PUSH_CONFIGURED = PUSH_WORKER_URL && PUSH_WORKER_URL.indexOf("REPLACE-WITH-YOUR-SUBDOMAIN") === -1;
  var FOLLOW_KEY = "sagaworld-follow-v1";
  var FLASH_TIMER = null;

  function pushSupported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) && ("Notification" in window);
  }
  // Browser / environment detection for the Follow guidance message.
  // iOS Safari only allows Web Push for Home-Screen web apps (Apple rule);
  // in-app WebViews (Facebook, Instagram, WhatsApp, ...) usually have no
  // service worker / PushManager at all.
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  }
  function isStandalone() {
    return (window.navigator && window.navigator.standalone === true) ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }
  function isInAppWebView() {
    var ua = navigator.userAgent || "";
    return /FBAN|FBAV|Instagram|WhatsApp|Twitter|Line\/|KAKAOTALK|Snapchat|Pinterest|WeChat|MicroMessenger|GSA\/|TikTok|Musical_ly/i.test(ua) ||
      (/\bwv\b/.test(ua) && /Android/.test(ua));
  }
  function pushGuidance() {
    if (isIOS() && !isStandalone()) return "Add this site to your Home Screen for notifications";
    if (isInAppWebView()) return "Open in Chrome, Firefox or Safari for notifications";
    return "Open in Chrome, Firefox, Edge or Safari for notifications";
  }
  function fetchWithTimeout(url, opts, ms) {
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) {}
    var p = fetch(url, ctrl ? Object.assign({}, opts, { signal: ctrl.signal }) : opts);
    if (ctrl) {
      var timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || 15000);
      p = p.then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
    }
    return p;
  }
  async function postSubscribe(sub) {
    // POST the push subscription to the Worker, with ONE retry on a
    // slow/flaky connection (short timeout each try).
    var url = PUSH_WORKER_URL.replace(/\/$/, "") + "/subscribe";
    var body = JSON.stringify(sub.toJSON());
    var lastErr = null;
    for (var attempt = 0; attempt < 2; attempt++) {
      try {
        var res = await fetchWithTimeout(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body
        }, 15000);
        if (res.ok) return true;
        lastErr = new Error("subscribe failed: " + res.status);
      } catch (e) { lastErr = e; }
      if (attempt === 0) await new Promise(function (r) { setTimeout(r, 1500); });
    }
    throw lastErr || new Error("subscribe failed");
  }
  function b64ToUint8(base64) {
    var s = base64.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function followState() {
    try { return window.localStorage.getItem(FOLLOW_KEY) || ""; } catch (e) { return ""; }
  }
  function setFollowState(v) {
    try {
      if (v) window.localStorage.setItem(FOLLOW_KEY, v);
      else window.localStorage.removeItem(FOLLOW_KEY);
    } catch (e) {}
  }
  function paintFollowButtons() {
    var on = !!followState();
    var btns = document.querySelectorAll(".follow-btn");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.classList.toggle("is-following", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      var lbl = b.querySelector(".follow-label");
      if (lbl && !b.getAttribute("data-flashing")) lbl.textContent = on ? "Following" : "Follow";
    }
  }
  function flashLabel(btn, text, ms) {
    var lbl = btn.querySelector(".follow-label");
    if (!lbl) return;
    btn.setAttribute("data-flashing", "1");
    lbl.textContent = text;
    if (FLASH_TIMER) clearTimeout(FLASH_TIMER);
    FLASH_TIMER = setTimeout(function () {
      btn.removeAttribute("data-flashing");
      paintFollowButtons();
    }, ms || 4000);
  }
  async function followOn(btn) {
    // Browsers without Web Push (iOS Safari in a regular tab, in-app
    // WebViews, old browsers): keep the in-site-only follow AND tell the
    // user how to get notifications — never a dead "Follow failed".
    if (!pushSupported() || !PUSH_CONFIGURED) {
      setFollowState("site"); paintFollowButtons();
      flashLabel(btn, pushGuidance(), 6000);
      return;
    }
    setFollowState("push"); paintFollowButtons(); // instant: show Following at once, verify in background
    var reg, sub;
    try {
      reg = await navigator.serviceWorker.register("/sw.js");
    } catch (e) {
      // Service worker failed (in-app WebView, private mode, ...): fall
      // back to in-site-only follow + guidance, not "Follow failed".
      setFollowState("site"); paintFollowButtons();
      flashLabel(btn, pushGuidance(), 6000);
      return;
    }
    var permission = "default";
    try { permission = await Notification.requestPermission(); } catch (e) {}
    if (permission === "denied") {
      // Keep the in-site-only follow; tell them where to allow it.
      setFollowState("site"); paintFollowButtons();
      flashLabel(btn, "Blocked — allow notifications in site settings", 6000);
      return;
    }
    if (permission !== "granted") {
      // Dismissed the prompt: keep the in-site-only follow, no failure.
      setFollowState("site"); paintFollowButtons();
      return;
    }
    try {
      sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: b64ToUint8(PUSH_VAPID_PUBLIC_KEY)
        });
      }
      await postSubscribe(sub);
      setFollowState("push");
    } catch (e) {
      // Slow/flaky connection (or a subscribe error): do NOT destroy the
      // local push subscription and do NOT show "failed". Keep the
      // in-site-only follow; the next visit retries the server
      // registration (see syncPendingPush in initFollow).
      setFollowState("site"); paintFollowButtons();
      flashLabel(btn, "Following on this site — notifications will try again", 6000);
    }
  }
  async function syncPendingPush() {
    // Complete a push registration that failed earlier (slow connection):
    // if we have an in-site-only follow but the browser already holds a
    // push subscription, try to register it with the server now.
    if (!pushSupported() || !PUSH_CONFIGURED) return;
    if (followState() !== "site") return;
    try {
      var reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return;
      var sub = await reg.pushManager.getSubscription();
      if (!sub) return;
      await postSubscribe(sub);
      setFollowState("push"); paintFollowButtons();
    } catch (e) { /* stay on in-site-only follow; retry next visit */ }
  }
  async function followOff() {
    var wasPush = followState() === "push";
    setFollowState(""); paintFollowButtons(); // instant: show Follow at once, unsubscribe in background
    if (wasPush && PUSH_CONFIGURED) {
      try {
        var reg = await navigator.serviceWorker.getRegistration();
        var sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          await fetch(PUSH_WORKER_URL.replace(/\/$/, "") + "/unsubscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint })
          });
          await sub.unsubscribe();
        }
      } catch (e) {}
    }
    setFollowState("");
  }
  function initFollow() {
    var btns = document.querySelectorAll(".follow-btn");
    if (!btns.length) return;
    paintFollowButtons();
    syncPendingPush(); // fire-and-forget: complete an earlier failed push registration
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function (ev) {
        var btn = ev.currentTarget;
        btn.disabled = true;
        var done = function () { btn.disabled = false; paintFollowButtons(); };
        if (followState()) followOff().then(done, done);
        else followOn(btn).then(done, done);
      });
    }
  }
  initFollow();
})();

/* Ad auto-refresh (user 2026-12-04): banner ads reload with a fresh ad
   every 60s, like AdSense — more impressions per visit on long story
   pages. ALL slots on the page refresh (not only the ones in view), even
   when the tab is in the background. Slots reload ONE AT A TIME so each
   ad renders correctly (loading several at once made most of them vanish). */
(function(){
  function reloadSlot(el, key, w, h, done){
    if(!key){if(done)done();return;}
    var fmt=el.getAttribute("data-ad-format");
    // Lock the slot's current height so the page doesn't jump while the ad
    // reloads (prevents the scroll jolt while reading with audio on).
    var curH=el.offsetHeight;
    if(curH>0){el.style.minHeight=curH+"px";}
    // Side rails: hide until the fresh ad is re-scaled, so the refresh
    // never flashes the small native-size ad before fitRailMain fits it.
    if(el.classList && el.classList.contains("ad-rail")){el.style.opacity="0";}
    el.innerHTML="";
    if(fmt==="native"){
      var s=document.createElement("script");
      s.async=true;
      s.setAttribute("fetchpriority","high");
      s.setAttribute("data-cfasync","false");
      s.src="https://bauval.org/21/"+key;
      var finished=false;
      var fin=function(){if(!finished){finished=true;if(done)done();}};
      s.onload=fin; s.onerror=fin;
      el.appendChild(s);
      // Re-create the container div the native script injects into — it
      // was wiped by innerHTML="" above. Without it the fresh script has
      // nowhere to render and the slot stays blank. This is why the 6s
      // retry (and the 60s refresh) never filled the middle blank on
      // #173, while a manual page refresh did.
      var c=document.createElement("div");
      c.id="container-"+key;
      el.appendChild(c);
      setTimeout(fin, 5000);
      return;
    }
    if(!w||!h){if(done)done();return;}
    var s1=document.createElement("script");
    s1.text="atOptions={'key':'"+key+"','format':'iframe','height':"+h+",'width':"+w+",'params':{}};";
    el.appendChild(s1);
    var s2=document.createElement("script");
    s2.setAttribute("data-cfasync","false");
    s2.src="https://bauval.org/22/"+key;
    var finished=false;
    var fin=function(){if(!finished){finished=true;if(done)done();}};
    s2.onload=fin; s2.onerror=fin;
    el.appendChild(s2);
    setTimeout(fin, 5000);
    // Side rails: re-apply the scale-up so the single rail ad keeps
    // filling the screen to the bottom after every refresh.
    if(el.classList && el.classList.contains("ad-rail")) fitRailMain(el, w, h);
  }
  // Scale a single rail ad up so it fills the screen from the gold line
  // to the bottom (user 2026-12-05: resize the SAME ad, do not add a
  // second one). Mirrors fitRail() in the rail loader.
  function fitRailMain(el, w, h){
    if(!el || !w || !h) return;
    var vh=window.innerHeight||0;
    var avail=vh-72;
    if(avail<=0) return;
    var scale=avail/h;
    var wrap=document.querySelector(".wrap");
    var sideSpace=wrap?(window.innerWidth-wrap.offsetWidth)/2:w;
    if(sideSpace<=0)sideSpace=w;
    var maxScale=sideSpace/w;
    if(scale>maxScale)scale=maxScale;
    var isRight=el.classList.contains("ad-rail-right");
    var tries=0;
    var iv=setInterval(function(){
      var fr=el.querySelector("iframe");
      if(fr){clearInterval(iv);fr.style.transform="scale("+scale+")";fr.style.transformOrigin=isRight?"top right":"top left";el.style.opacity="1";}
      tries++;if(tries>60)clearInterval(iv);
    },100);
  }
  function refreshOnce(){
    var all=document.querySelectorAll(".ad-refresh[data-ad-key]");
    var idx=0;
    var railsCleared=false;
    (function next(){
      if(idx>=all.length)return;
      var el=all[idx++];
      // Side rails change TOGETHER (user 2026-12-05): when the refresh
      // reaches the first rail slot, blank ALL rail slots at the same
      // moment, so both sides change at once instead of one after the
      // other. They refill one by one (atOptions is a single global).
      if(!railsCleared && el.classList && el.classList.contains("ad-rail")){
        railsCleared=true;
        var rs=document.querySelectorAll(".ad-rail.ad-refresh[data-ad-key]");
        for(var i=0;i<rs.length;i++){
          var r=rs[i];
          var hh=r.offsetHeight;
          if(hh>0){r.style.minHeight=hh+"px";}
          r.innerHTML="";
        }
      }
      reloadSlot(el, el.getAttribute("data-ad-key"), el.getAttribute("data-ad-w"), el.getAttribute("data-ad-h"), next);
    })();
  }
  setInterval(refreshOnce, 60000);
  // Native banner first-load retry (user 2026-12-05): the middle native
  // ad sometimes stays blank on first load but appears after a manual
  // page refresh, so retry any native slot that is still empty a few
  // seconds after the page loads. Runs once only.
  // BUG FIX 2026-12-05: the old "filled" check looked for any non-script
  // child element — but the native slot ALWAYS contains an empty
  // <div id="container-KEY">, so the check always said "filled" and the
  // retry NEVER fired. Now check the container's actual content.
  setTimeout(function(){
    var natives=document.querySelectorAll('.ad-refresh[data-ad-format="native"][data-ad-key]');
    for(var i=0;i<natives.length;i++){
      var n=natives[i];
      var filled=false;
      var cont=n.querySelector('[id^="container-"]');
      if(cont && cont.innerHTML.trim().length>0) filled=true;
      if(!filled && n.getElementsByTagName("a").length>0) filled=true;
      if(!filled && n.getElementsByTagName("img").length>0) filled=true;
      if(!filled){
        reloadSlot(n, n.getAttribute("data-ad-key"), n.getAttribute("data-ad-w"), n.getAttribute("data-ad-h"), null);
      }
    }
  }, 6000);
})();
