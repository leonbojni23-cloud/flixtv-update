// BoredFlix service-worker registration
(function () {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (window.location.protocol !== "https:" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") return;

  var swPath = "/sw.js";
  var log = function () {};

  function register() {
    navigator.serviceWorker
      .register(swPath, { scope: "/" })
      .then(function (reg) {
        log("registered", reg.scope);
        reg.addEventListener("updatefound", function () {
          var worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", function () {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              worker.postMessage("SKIP_WAITING");
            }
          });
        });
      })
      .catch(function (err) {
        log("registration failed", err);
      });
  }

  if (document.readyState === "complete") {
    setTimeout(register, 1000);
  } else {
    window.addEventListener("load", function () {
      setTimeout(register, 1000);
    });
  }
})();
