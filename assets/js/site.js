/* site-v4 — ledger interactions (press feedback + work filter). No dependencies. */
(function () {
  "use strict";

  /* 1. Press feedback: scale(0.97) within 100ms; cancelled on drag, pointercancel, pointerleave. */
  var pressEl = null;
  var pressTimer = 0;
  var sx = 0;
  var sy = 0;

  function cancelPress() {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = 0;
    }
    if (pressEl) {
      pressEl.classList.remove("is-press");
      pressEl = null;
    }
  }

  var PRESSABLE = "[data-press], .filter, .tlink, .sechead__link, .pager a, .linkrow a, .crumb a";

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
    }, 40);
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

  /* 2. Work list filter. */
  var filters = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
  var rows = Array.prototype.slice.call(document.querySelectorAll("[data-cat]"));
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
      });
    });
  }
})();
