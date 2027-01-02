/* site-v4.2 — living monochrome editorial. No dependencies.
   1. press feedback (opacity / brightness, offline drag cancel)
   2. sliding tab indicator (transform 220ms, slides from the tab you came from)
   3. work list filter
   4. page leave fade + back-navigation scroll restore
   5. count-up numbers (once on entry, final value restored exactly)
   6. measured bars grow on entry
   7. scroll reading progress (1px) + micro parallax
   8. signature terrain: ambient drift, tide, pointer tilt, drag inertia,
      peak hover/focus ridge highlight + leader snap, dark label pills, tap/Enter to open
*/
(function () {
  "use strict";

  var doc = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reduce = !!(mq && mq.matches);
  doc.setAttribute("data-motion", reduce ? "reduced" : "on");

  /* ───────────── 0. scroll restore (back / forward) ───────────── */
  if ("scrollRestoration" in history) {
    try { history.scrollRestoration = "auto"; } catch (e) { /* ignore */ }
  }
  var SCROLL_KEY = "v42.scroll";
  var scrollMap = {};
  try { scrollMap = JSON.parse(sessionStorage.getItem(SCROLL_KEY) || "{}") || {}; } catch (e) { scrollMap = {}; }

  function saveScroll() {
    scrollMap[location.pathname] = Math.round(window.scrollY || 0);
    try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify(scrollMap)); } catch (e) { /* ignore */ }
  }

  var navEntry = (window.performance && performance.getEntriesByType)
    ? performance.getEntriesByType("navigation")[0] : null;
  var isBack = !!(navEntry && navEntry.type === "back_forward");
  if (isBack && scrollMap[location.pathname] > 0) {
    var restoreY = scrollMap[location.pathname];
    var restore = function () { window.scrollTo(0, restoreY); };
    restore();
    window.addEventListener("load", function () {
      restore();
      setTimeout(restore, 60);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { setTimeout(restore, 40); });
      }
    });
  }
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) document.body.classList.remove("is-leaving");
  });
  window.addEventListener("pagehide", saveScroll);

  /* ───────────── 1. press feedback ───────────── */
  var pressEl = null, pressTimer = 0, sx = 0, sy = 0;
  var PRESSABLE = "[data-press], .filter, .tlink, .sechead__link, .pager a, .linkrow a, .crumb a";

  function cancelPress() {
    if (pressTimer) { clearTimeout(pressTimer); pressTimer = 0; }
    if (pressEl) { pressEl.classList.remove("is-press"); pressEl = null; }
  }

  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    var el = e.target && e.target.closest ? e.target.closest(PRESSABLE) : null;
    if (!el) return;
    cancelPress();
    pressEl = el;
    sx = e.clientX;
    sy = e.clientY;
    pressTimer = setTimeout(function () {
      pressTimer = 0;
      if (pressEl === el) el.classList.add("is-press");
    }, 60);
  }, { passive: true });

  document.addEventListener("pointermove", function (e) {
    if (!pressEl) return;
    if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) cancelPress();
  }, { passive: true });

  document.addEventListener("pointerup", cancelPress, { passive: true });
  document.addEventListener("pointercancel", cancelPress, { passive: true });
  document.addEventListener("pointerleave", cancelPress, { passive: true });
  window.addEventListener("blur", cancelPress);
  window.addEventListener("scroll", cancelPress, { passive: true });

  /* ───────────── 2. sliding tab indicator ───────────── */
  var nav = document.querySelector("[data-nav]");
  var ind = nav ? nav.querySelector(".nav__ind") : null;
  var navLinks = nav ? Array.prototype.slice.call(nav.querySelectorAll("a")) : [];
  var activeIdx = -1;
  for (var ni = 0; ni < navLinks.length; ni++) {
    if (navLinks[ni].getAttribute("aria-current") === "page") activeIdx = ni;
  }

  function placeInd(idx, animate) {
    if (!ind || idx < 0 || !navLinks[idx]) return;
    var a = navLinks[idx];
    ind.classList.toggle("no-anim", !animate);
    ind.style.setProperty("--ind-x", a.offsetLeft + "px");
    ind.style.setProperty("--ind-w", a.offsetWidth + "px");
    ind.classList.add("is-ready");
    if (!animate) {
      /* force style flush so the next animated move starts from here */
      void ind.offsetWidth;
      ind.classList.remove("no-anim");
    }
  }

  var fromIdx = null;
  try {
    var nf = sessionStorage.getItem("v42.navFrom");
    if (nf !== null) { fromIdx = parseInt(nf, 10); sessionStorage.removeItem("v42.navFrom"); }
  } catch (e) { fromIdx = null; }

  function initInd() {
    if (!ind || activeIdx < 0) return;
    var canSlide = fromIdx !== null && fromIdx !== activeIdx && fromIdx >= 0 &&
      fromIdx < navLinks.length && !reduce;
    if (canSlide) {
      placeInd(fromIdx, false);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { placeInd(activeIdx, true); });
      });
    } else {
      placeInd(activeIdx, false);
    }
    fromIdx = null;
  }
  initInd();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (reduce) placeInd(activeIdx, false); });
  }
  var indRaf = 0;
  window.addEventListener("resize", function () {
    if (indRaf) return;
    indRaf = requestAnimationFrame(function () { indRaf = 0; placeInd(activeIdx, false); });
  });

  if (nav) {
    nav.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a") : null;
      if (!a) return;
      try { if (activeIdx >= 0) sessionStorage.setItem("v42.navFrom", String(activeIdx)); } catch (err) { /* ignore */ }
    });
  }

  /* ───────────── 3. work list filter ───────────── */
  var filters = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
  var rows = Array.prototype.slice.call(document.querySelectorAll("[data-cat]"));
  var groups = Array.prototype.slice.call(document.querySelectorAll(".workgroup"));
  if (filters.length && rows.length) {
    filters.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var f = btn.getAttribute("data-filter");
        filters.forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        rows.forEach(function (r) {
          if (f === "all" || r.getAttribute("data-cat") === f) r.removeAttribute("hidden");
          else r.setAttribute("hidden", "");
        });
        groups.forEach(function (g) {
          var vis = g.querySelectorAll(".wrow:not([hidden])").length;
          if (vis) g.removeAttribute("hidden");
          else g.setAttribute("hidden", "");
        });
      });
    });
  }

  /* ───────────── 4. page leave fade ───────────── */
  var leaving = false;
  function leaveTo(href) {
    if (leaving) return;
    leaving = true;
    if (reduce) { window.location.href = href; return; }
    saveScroll();
    document.body.classList.add("is-leaving");
    setTimeout(function () { window.location.href = href; }, 170);
  }

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    if (a.target && a.target !== "_self") return;
    if (a.hasAttribute("download")) return;
    var href = a.getAttribute("href");
    if (!href || href.charAt(0) === "#" || /^(mailto:|tel:|javascript:)/i.test(href)) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return;
    if (reduce) return;
    e.preventDefault();
    leaveTo(url.href);
  });

  /* ───────────── 5. count-up numbers ───────────── */
  var counters = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));

  function numTextNode(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      if (/\d/.test(n.nodeValue)) return n;
    }
    return null;
  }

  function parseCount(text) {
    var m = /^([^0-9]*?)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/.exec(text);
    if (!m) return null;
    var numStr = m[2];
    var value = parseFloat(numStr.replace(/,/g, ""));
    if (!isFinite(value)) return null;
    return {
      prefix: m[1],
      value: value,
      decimals: (numStr.split(".")[1] || "").length,
      suffix: m[3],
      grouped: numStr.indexOf(",") >= 0,
      raw: text
    };
  }

  function fmtCount(n, info) {
    var s = n.toFixed(info.decimals);
    if (info.grouped) {
      var parts = s.split(".");
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      s = parts.join(".");
    }
    return info.prefix + s + info.suffix;
  }

  function runCount(el) {
    if (el.__counted) return;
    el.__counted = true;
    if (reduce) return;
    var node = numTextNode(el);
    if (!node) return;
    var info = parseCount(node.nodeValue);
    if (!info || info.value === 0) return;
    var D = 640;
    var t0 = 0;
    el.classList.add("is-counting");
    node.nodeValue = fmtCount(0, info);
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / D);
      var e = 1 - Math.pow(1 - p, 3);
      if (p >= 1) {
        node.nodeValue = info.raw;
        el.classList.remove("is-counting");
        return;
      }
      node.nodeValue = fmtCount(info.value * e, info);
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  if (counters.length) {
    if (reduce || !("IntersectionObserver" in window)) {
      counters.forEach(function (el) { el.__counted = true; });
    } else {
      var cio = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (en.isIntersecting) { runCount(en.target); cio.unobserve(en.target); }
        });
      }, { threshold: 0.25 });
      counters.forEach(function (el) { cio.observe(el); });
    }
  }

  /* ───────────── 6. measured bars grow on entry ───────────── */
  var barSets = Array.prototype.slice.call(document.querySelectorAll(".bars"));
  barSets.forEach(function (b) {
    var fills = Array.prototype.slice.call(b.querySelectorAll(".bars__fill"));
    fills.forEach(function (f, i) { f.style.transitionDelay = (i * 45) + "ms"; });
    if (reduce || !("IntersectionObserver" in window)) { b.classList.add("is-in"); return; }
    var bio = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (en.isIntersecting) { b.classList.add("is-in"); bio.disconnect(); }
      });
    }, { threshold: 0.18 });
    bio.observe(b);
  });

  /* ───────────── 7. scroll progress + micro parallax ───────────── */
  var pbar = document.querySelector("[data-progress]");
  var parEls = Array.prototype.slice.call(document.querySelectorAll(".pagehead h1, .abouthead h1, .casehead__title"));
  var scrollQueued = false;

  function onScroll() {
    var max = Math.max(1, doc.scrollHeight - window.innerHeight);
    var y = window.scrollY || doc.scrollTop || 0;
    if (pbar) {
      var p = Math.max(0, Math.min(1, y / max));
      pbar.style.transform = "scaleX(" + p.toFixed(4) + ")";
    }
    if (!reduce && parEls.length) {
      var sy = Math.min(y, 260);
      var tr = "translate3d(0," + (sy * -0.035).toFixed(2) + "px,0)";
      for (var k = 0; k < parEls.length; k++) parEls[k].style.transform = tr;
    }
  }
  window.addEventListener("scroll", function () {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () { scrollQueued = false; onScroll(); });
  }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ───────────── 8. signature terrain ───────────── */
  var cv = document.getElementById("kick");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  if (!ctx) return;

  var PEAKS = [
    { x: -0.12, y: -0.17, w: 1.00, name: "외출·휴가판", val: "v1.0.110", href: "work/vacation-board.html" },
    { x: 0.25, y: -0.19, w: 1.05, name: "실전 투자 포트폴리오", val: "20,547,819원", href: "work/real-portfolio.html" },
    { x: -0.21, y: 0.20, w: 0.96, name: "주식 매매기법 실험실", val: "+158.05%", href: "work/trading-lab.html" },
    { x: 0.23, y: 0.23, w: 0.88, name: "동네주주", val: "40개 행정동", href: "work/dongnejuju.html" }
  ];

  var W = 0, H = 0, dpr = 1, nRows = 48, nCols = 108, grad = null;
  var az = 0.42, azVel = 0;
  var tx = 0, ty = 0, txT = 0, tyT = 0;
  var press = 0, pressT = 0;
  var tSec = 0, lastTs = 0, raf = 0;
  var hover = -1, dragging = false, moved = 0, lastX = 0, lastY = 0;
  var downX = 0, downY = 0, downT = 0;
  var peakPos = [];
  var labelGeo = [];
  var hoverAmt = [0, 0, 0, 0];

  var AZ_DRIFT = 0.022;          /* rad/s — 한 바퀴 약 4.8분, 아주 느린 상시 회전 */
  var PILL = { padX: 6.5, padY: 4, name: 14, val: 12.5, radius: 5 };
  var INTRO_MS = 900;            /* 진입 1회: 지형이 0.9초에 걸쳐 천천히 솟아오름 */
  var introStart = 0;

  function resize() {
    var r = cv.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var narrow = W < 560;
    nRows = narrow ? 32 : 48;
    nCols = narrow ? 60 : 108;
    grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, "rgba(242,242,239,0)");
    grad.addColorStop(0.09, "rgba(242,242,239,1)");
    grad.addColorStop(0.91, "rgba(242,242,239,1)");
    grad.addColorStop(1, "rgba(242,242,239,0)");
    draw();
  }

  var rpeaks = PEAKS.map(function () { return { u: 0, v: 0, w: 1, src: null }; });
  function rot(a) {
    var c = Math.cos(a), s = Math.sin(a);
    for (var i = 0; i < PEAKS.length; i++) {
      var p = PEAKS[i];
      rpeaks[i].u = p.x * c - p.y * s;
      rpeaks[i].v = p.x * s + p.y * c;
      rpeaks[i].w = p.w;
      rpeaks[i].src = p;
    }
  }
  var SU = 0.150, SV = 0.128;
  function height(u, v) {
    var h = 0;
    for (var i = 0; i < 4; i++) {
      var du = u - rpeaks[i].u, dv = v - rpeaks[i].v;
      h += rpeaks[i].w * Math.exp(-(du * du) / (2 * SU * SU) - (dv * dv) / (2 * SV * SV));
    }
    h += 0.07 * Math.exp(-((v + 0.02) * (v + 0.02)) / (2 * 0.30 * 0.30)) * (0.76 + 0.24 * Math.sin(u * 5.2 + 0.8));
    /* tide: 천천히 흐르는 물결 두 겹 (호흡) */
    h += 0.056 * Math.sin(u * 4.4 + v * 2.6 + tSec * 0.85);
    h += 0.022 * Math.sin(v * 7.0 - tSec * 0.5 + 1.3);
    return h;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function overlap(a, b) {
    return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  }

  function layoutLabels(metrics) {
    /* 고정 순서로 배치한다(hover 때 라벨이 튀지 않도록). */
    var order = [];
    for (var i = 0; i < 4; i++) order.push(i);
    var placed = [];
    var geo = [null, null, null, null];
    var margin = 3;
    for (var oi = 0; oi < order.length; oi++) {
      var idx = order[oi];
      var q = peakPos[idx];
      var m = metrics[idx];
      var pillW = Math.min(W - margin * 2, m.w + PILL.padX * 2);
      var pillH = m.h + PILL.padY * 2;
      var lx = Math.max(pillW / 2 + margin, Math.min(W - pillW / 2 - margin, q.x));
      var above = q.y - 14 - pillH >= margin;
      var top = above ? q.y - 14 - pillH : q.y + 16;
      var rect = { l: lx - pillW / 2, r: lx + pillW / 2, t: top, b: top + pillH };

      function blocked(r) {
        if (r.t < margin || r.b > H - margin) return true;
        if (r.l < margin || r.r > W - margin) return true;
        for (var p = 0; p < placed.length; p++) if (overlap(r, placed[p])) return true;
        /* don't cover any other crest dot */
        for (var k = 0; k < peakPos.length; k++) {
          if (k === idx) continue;
          var pp = peakPos[k];
          if (pp.x > r.l - 4 && pp.x < r.r + 4 && pp.y > r.t - 4 && pp.y < r.b + 4) return true;
        }
        return false;
      }

      var tries = [
        [0, 0], [0, above ? -1 : 1],
        [-(pillW * 0.35), 0], [pillW * 0.35, 0],
        [0, above ? -2 : 2], [0, above ? 1 : -1],
        [-(pillW * 0.65), 0], [pillW * 0.65, 0]
      ];
      var ok = false;
      for (var ti = 0; ti < tries.length; ti++) {
        var dx = tries[ti][0], dyUnit = tries[ti][1];
        var stepY = (pillH + 5) * (above ? -1 : 1);
        var cx = Math.max(pillW / 2 + margin, Math.min(W - pillW / 2 - margin, lx + dx));
        var cy = top + dyUnit * stepY;
        var cand = { l: cx - pillW / 2, r: cx + pillW / 2, t: cy, b: cy + pillH };
        if (!blocked(cand)) { lx = cx; top = cy; rect = cand; ok = true; break; }
      }
      if (!ok) {
        /* 마지막 안전장치: 캔버스 안으로 강제 클램프 */
        lx = Math.max(pillW / 2 + margin, Math.min(W - pillW / 2 - margin, lx));
        top = Math.max(margin, Math.min(H - margin - pillH, top));
        rect = { l: lx - pillW / 2, r: lx + pillW / 2, t: top, b: top + pillH };
      }
      placed.push(rect);
      geo[idx] = { lx: lx, top: top, w: pillW, h: pillH, rect: rect, above: top + pillH < q.y, m: m };
    }
    return geo;
  }

  function draw() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    rot(az + tx * 0.16);
    var padX = W * 0.015;
    var top = H * 0.10, bottom = H * 0.86;
    var spanY = bottom - top;
    var spanX = W - padX * 2;
    var cx = W / 2 + tx * W * 0.012;
    var persp = 1.52 - ty * 0.16;
    var breathe = reduce ? 1 : 1 + Math.sin(tSec * 0.9) * 0.032;
    /* 진입 리빌: 0.9초 동안 지형이 0.74→1로 솟고 선·라벨이 함께 옅게 나타난다 */
    var intro = 1;
    if (!reduce) {
      if (!introStart) introStart = (window.performance && performance.now) ? performance.now() : 0;
      var nowMs = (window.performance && performance.now) ? performance.now() : introStart + INTRO_MS;
      var ip = Math.max(0, Math.min(1, (nowMs - introStart) / INTRO_MS));
      intro = 1 - Math.pow(1 - ip, 3);
    }
    var introAmp = 0.74 + 0.26 * intro;
    var introAlpha = 0.25 + 0.75 * intro;
    var introLabel = Math.max(0, Math.min(1, (intro - 0.30) / 0.70));
    var ampF = 0.40 * breathe * introAmp * (1 + press * 0.11) * (1 - ty * 0.05);

    var i, j;
    for (i = 0; i < nRows; i++) {
      var t = i / (nRows - 1);
      var v = -0.5 + t;
      var yb = top + spanY * (0.06 + 0.94 * Math.pow(t, persp));
      var hw = spanX * 0.5 * (0.58 + 0.42 * t);
      var amp = spanY * ampF * (0.46 + 0.54 * t);
      ctx.beginPath();
      for (j = 0; j < nCols; j++) {
        var u = -0.5 + j / (nCols - 1);
        var x = cx + u * 2 * hw;
        var y = yb - height(u, v) * amp;
        if (y < 3) y = 3;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      var boost = 0;
      for (j = 0; j < 4; j++) {
        var dt2 = t - (rpeaks[j].v + 0.5);
        var band = Math.exp(-(dt2 * dt2) / (2 * 0.028 * 0.028));
        var act = (j === hover) ? hoverAmt[j] : 0;
        boost = Math.max(boost, band * (0.32 + act * 0.44) + act * 0.34 * Math.exp(-(dt2 * dt2) / (2 * 0.05 * 0.05)));
      }
      ctx.globalAlpha = Math.min(1, 0.04 + 0.80 * Math.pow(t, 1.45) + boost) * introAlpha;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    peakPos.length = 0;
    for (i = 0; i < 4; i++) {
      var p = rpeaks[i];
      var tp = Math.max(0, Math.min(1, p.v + 0.5));
      var ybp = top + spanY * (0.06 + 0.94 * Math.pow(tp, persp));
      var hwp = spanX * 0.5 * (0.58 + 0.42 * tp);
      var ampp = spanY * ampF * (0.46 + 0.54 * tp);
      var xp = cx + p.u * 2 * hwp;
      var yp = Math.max(17, ybp - height(p.u, p.v) * ampp);
      peakPos.push({ x: xp, y: yp });
    }

    var narrow = W < 560;
    var nameFont = '500 ' + (narrow ? 10.5 : 11) + 'px Pretendard, "Noto Sans KR", sans-serif';
    var valFont = '500 ' + (narrow ? 9.5 : 10) + 'px "IBM Plex Mono", Pretendard, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    var metrics = [];
    for (i = 0; i < 4; i++) {
      ctx.font = nameFont;
      var nw = ctx.measureText(PEAKS[i].name).width;
      ctx.font = valFont;
      var vw = ctx.measureText(PEAKS[i].val).width;
      metrics.push({ w: Math.ceil(Math.max(nw, vw)), h: 24 });
    }
    labelGeo = layoutLabels(metrics);

    /* leader stems first (under pills) */
    for (i = 0; i < 4; i++) {
      var q = peakPos[i], g = labelGeo[i];
      if (!g) continue;
      var hv = reduce ? (i === hover ? 1 : 0) : hoverAmt[i];
      var attachX = Math.max(g.rect.l + 7, Math.min(g.rect.r - 7, q.x));
      var attachY = g.above ? g.rect.b + 1 : g.rect.t - 1;
      var startY = q.y + (g.above ? -4 : 4);
      var ex = q.x + (attachX - q.x) * (0.35 + 0.65 * hv);
      var ey = startY + (attachY - startY) * (0.35 + 0.65 * hv);
      ctx.globalAlpha = introLabel;
      ctx.strokeStyle = "rgba(242,242,239," + (0.34 + hv * 0.62).toFixed(3) + ")";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(q.x, startY);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      /* 리더 끝 점: 항상 얇게, hover 시 뚜렷하게 스냅 */
      ctx.fillStyle = "rgba(242,242,239," + (0.50 + hv * 0.50).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(ex, ey, 1.3 + hv * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    /* label pills — 능선을 덜 가리는 얇은 다크 플레이트, hover 시에만 테두리·명도가 살아난다 */
    for (i = 0; i < 4; i++) {
      var q2 = peakPos[i], gg = labelGeo[i];
      if (!gg) continue;
      var hvv = reduce ? (i === hover ? 1 : 0) : hoverAmt[i];
      var r = gg.rect;
      ctx.globalAlpha = introLabel;
      roundRect(r.l, r.t, gg.w, gg.h, PILL.radius);
      ctx.fillStyle = "rgba(10,11,12," + (0.80 + hvv * 0.16).toFixed(3) + ")";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(242,242,239," + (0.08 + hvv * 0.62).toFixed(3) + ")";
      ctx.stroke();

      var ny = r.t + PILL.padY + 10.5;
      var vy = r.t + PILL.padY + PILL.name + 9.5;
      ctx.font = nameFont;
      ctx.fillStyle = "rgba(242,242,239," + (0.78 + hvv * 0.22).toFixed(3) + ")";
      ctx.fillText(PEAKS[i].name, gg.lx, ny);
      ctx.font = valFont;
      ctx.fillStyle = "rgba(242,242,239," + (0.54 + hvv * 0.42).toFixed(3) + ")";
      ctx.fillText(PEAKS[i].val, gg.lx, vy);
    }

    /* crest dots + hover ring on top */
    for (i = 0; i < 4; i++) {
      var q3 = peakPos[i];
      var hvi = reduce ? (i === hover ? 1 : 0) : hoverAmt[i];
      ctx.globalAlpha = introLabel;
      ctx.fillStyle = hvi > 0.05 ? "rgba(242,242,239,1)" : "rgba(242,242,239,0.9)";
      ctx.beginPath();
      ctx.arc(q3.x, q3.y, 2.1 + hvi * 1.3, 0, Math.PI * 2);
      ctx.fill();
      if (hvi > 0.05) {
        ctx.strokeStyle = "rgba(242,242,239," + (0.9 * hvi).toFixed(3) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(q3.x, q3.y, 7 + hvi * 4.5 + (reduce ? 0 : Math.sin(tSec * 4) * 1.2 * hvi), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function hitPeak(x, y) {
    /* pill first, then crest dot */
    for (var i = 0; i < 4; i++) {
      var g = labelGeo[i];
      if (g && x > g.rect.l && x < g.rect.r && y > g.rect.t && y < g.rect.b) return i;
    }
    var best = -1, bd = 1e9;
    var limit = W < 560 ? 46 : 40;
    for (var k = 0; k < peakPos.length; k++) {
      var p = peakPos[k];
      var dx = p.x - x, dy = p.y - y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < bd) { bd = d; best = k; }
    }
    return bd <= limit ? best : -1;
  }

  function setHover(i) {
    if (i === hover) return;
    hover = i;
    cv.classList.toggle("is-peak", hover >= 0 && !dragging);
    if (reduce) draw();
  }

  function local(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  cv.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    var p = local(e);
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    downX = p.x;
    downY = p.y;
    downT = Date.now();
    pressT = 1;
    azVel = 0;
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    cv.classList.add("is-drag");
    cv.classList.remove("is-peak");
    if (e.pointerType !== "mouse") {
      txT = (p.x / W - 0.5) * 2;
      tyT = (p.y / H - 0.5) * 2;
      setHover(hitPeak(p.x, p.y));
    }
    if (reduce) draw();
  });

  cv.addEventListener("pointermove", function (e) {
    var p = local(e);
    if (dragging) {
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      var d = dx * 0.0062;
      az += d;
      azVel = azVel * 0.6 + d * 0.4;
      if (reduce) draw();
      return;
    }
    if (e.pointerType === "mouse") {
      txT = (p.x / W - 0.5) * 2;
      tyT = (p.y / H - 0.5) * 2;
      setHover(hitPeak(p.x, p.y));
      if (reduce) { tx = txT; ty = tyT; draw(); }
    }
  });

  function endDrag(canceled) {
    if (!dragging) return;
    dragging = false;
    pressT = 0;
    cv.classList.remove("is-drag");
    if (!canceled) {
      var dt = Date.now() - downT;
      if (moved < 9 && dt < 420) {
        var i = hitPeak(downX, downY);
        if (i >= 0) { leaveTo(PEAKS[i].href); return; }
      }
    }
    if (reduce) draw();
  }
  cv.addEventListener("pointerup", function () { endDrag(false); });
  cv.addEventListener("pointercancel", function () { endDrag(true); });
  cv.addEventListener("pointerleave", function () {
    if (dragging) return;
    txT = 0;
    tyT = 0;
    setHover(-1);
    if (reduce) { tx = 0; ty = 0; draw(); }
  });

  /* keyboard focus: 좌우 방향키로 봉우리 선택, Enter로 이동 */
  cv.addEventListener("focus", function () {
    if (hover < 0 && !dragging) setHover(0);
  });
  cv.addEventListener("blur", function () {
    if (!dragging) setHover(-1);
  });
  cv.addEventListener("keydown", function (e) {
    var k = e.key;
    if (k === "ArrowRight" || k === "ArrowDown") {
      setHover(hover < 0 ? 0 : (hover + 1) % 4);
      e.preventDefault();
    } else if (k === "ArrowLeft" || k === "ArrowUp") {
      setHover(hover < 0 ? 3 : (hover + 3) % 4);
      e.preventDefault();
    } else if (k === "Enter" || k === " ") {
      if (hover >= 0) { e.preventDefault(); leaveTo(PEAKS[hover].href); }
    } else if (k === "Escape") {
      setHover(-1);
    }
  });

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    tSec += dt;
    tx += (txT - tx) * Math.min(1, dt * 7);
    ty += (tyT - ty) * Math.min(1, dt * 7);
    press += (pressT - press) * Math.min(1, dt * 9);
    for (var h = 0; h < 4; h++) {
      var target = (h === hover) ? 1 : 0;
      hoverAmt[h] += (target - hoverAmt[h]) * Math.min(1, dt * 11);
    }
    if (!dragging) {
      az += azVel + dt * AZ_DRIFT;
      azVel *= Math.pow(0.9, dt * 60);
      if (Math.abs(azVel) < 0.00004) azVel = 0;
    }
    draw();
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (reduce || raf) return;
    lastTs = 0;
    raf = requestAnimationFrame(frame);
  }

  /* read-only geometry hook for capture / verification scripts */
  window.__v42 = {
    peaks: function () { return peakPos.map(function (p) { return { x: p.x, y: p.y }; }); },
    labels: function () {
      return labelGeo.map(function (g) {
        return g ? { l: g.rect.l, t: g.rect.t, r: g.rect.r, b: g.rect.b, w: g.w, h: g.h } : null;
      });
    },
    size: function () { return { w: W, h: H }; },
    hover: function () { return hover; }
  };

  introStart = (window.performance && performance.now) ? performance.now() : 0;

  if (window.ResizeObserver) {
    new ResizeObserver(function () { resize(); }).observe(cv);
  } else {
    window.addEventListener("resize", resize);
  }
  resize();
  start();
})();
