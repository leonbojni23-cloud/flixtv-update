// Hover/focus prefetch utility for faster client-side navigation
(function () {
  if (typeof window === "undefined") return;

  var config = {
    hoverDelay: 100,
    maxPrefetches: 8,
    respectDataSaver: true,
  };
  var prefetched = new Set();
  var inProgress = new Set();
  var timer = null;

  function connection() {
    return navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  }

  function slowConnection() {
    var c = connection();
    if (!c) return false;
    if (config.respectDataSaver && c.saveData) return true;
    var type = String(c.effectiveType || "");
    return type.indexOf("2g") >= 0 || type === "slow-2g";
  }

  function eligible(anchor) {
    if (!anchor || !anchor.href) return false;
    if (anchor.target === "_blank" || anchor.hasAttribute("download")) return false;
    if (anchor.dataset.noPrefetch !== undefined) return false;
    try {
      var url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return false;
      if (url.pathname === window.location.pathname) return false;
      if (url.pathname.indexOf("/watch/") === 0 || url.pathname.indexOf("/api/") === 0) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function prefetch(href) {
    if (prefetched.has(href) || inProgress.has(href)) return;
    if (prefetched.size + inProgress.size >= config.maxPrefetches) return;
    if (slowConnection()) return;
    inProgress.add(href);
    var link = document.createElement("link");
    link.rel = "prefetch";
    link.as = "document";
    link.href = href;
    link.onload = link.onerror = function () {
      inProgress.delete(href);
      prefetched.add(href);
    };
    document.head.appendChild(link);
  }

  function closestAnchor(target) {
    return target && target.closest ? target.closest("a[href]") : null;
  }

  document.addEventListener("pointerover", function (e) {
    var a = closestAnchor(e.target);
    if (!eligible(a)) return;
    clearTimeout(timer);
    var href = a.href;
    timer = setTimeout(function () {
      prefetch(href);
    }, config.hoverDelay);
  });
  document.addEventListener("pointerout", function () {
    clearTimeout(timer);
  });
  document.addEventListener("focusin", function (e) {
    var a = closestAnchor(e.target);
    if (eligible(a)) prefetch(a.href);
  });
})();
