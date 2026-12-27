(function () {
  "use strict";

  var DISMISS_KEY = "ale-nails-install-dismissed";
  var OVERLAY_ID = "ale-ios-install-overlay";
  var STYLE_ID = "ale-ios-install-style";

  function isStandalone() {
    return (
      window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
  }

  function isIOS() {
    var ua = window.navigator.userAgent || "";
    var platform = window.navigator.platform || "";
    var touchPoints = window.navigator.maxTouchPoints || 0;
    if (/iPhone|iPad|iPod/i.test(ua)) return true;
    return platform === "MacIntel" && touchPoints > 1;
  }

  function isIOSSafari() {
    if (!isIOS()) return false;
    var ua = window.navigator.userAgent || "";
    if (/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|YaBrowser|OPT\//i.test(ua)) return false;
    if (
      /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|WhatsApp|MicroMessenger|GSA\/|Snapchat|Pinterest|LinkedInApp|TikTok|BytedanceWebview|musical_ly|Barcelona/i.test(
        ua,
      )
    ) {
      return false;
    }
    if (!/Safari/i.test(ua) || !/Version\//i.test(ua)) return false;
    return true;
  }

  function wasDismissed() {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === "1";
    } catch (err) {
      return false;
    }
  }

  function rememberDismissed() {
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch (err) {}
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent =
      "html.ale-ios-browser .install-overlay:not(.ios-install-overlay){display:none!important}" +
      ".ios-install-overlay{z-index:40}" +
      ".ios-install-overlay .install-sheet{background:#fff}" +
      ".ios-install-copy{color:var(--muted,#8a7568);margin:0 0 14px;font-size:15px;line-height:1.45}" +
      ".ios-install-reminder{background:var(--card,#fff);border:1px solid var(--line,#e5dacd);border-radius:16px;margin:0 0 8px;padding:12px 14px;color:var(--text,#3b2a20);font-size:14px;line-height:1.45}" +
      ".ios-copy-status{min-height:18px;margin:8px 0 0;color:var(--sage,#4f7a5b);font-size:13px;font-weight:700;text-align:center}";
    document.head.appendChild(style);
  }

  function svgShare() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
      '<path d="M12 3.4v10.4" stroke-linecap="round"/>' +
      '<path d="M8.3 6.8 12 3.4l3.7 3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M7.2 10.4H6.3A2.3 2.3 0 0 0 4 12.7v6A2.3 2.3 0 0 0 6.3 21h11.4A2.3 2.3 0 0 0 20 18.7v-6a2.3 2.3 0 0 0-2.3-2.3h-.9" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  function svgAddHome() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
      '<rect x="4" y="4" width="16" height="16" rx="4.2"/>' +
      '<path d="M12 8.4v7.2M8.4 12h7.2" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  function svgCheck() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
      '<path d="M5.2 12.4 9.6 16.8 18.8 7.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg>"
    );
  }

  function svgSafari() {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="8.2"/>' +
      '<path d="m14.8 9.2-1.5 4.1-4.1 1.5 1.5-4.1 4.1-1.5Z" stroke-linejoin="round"/>' +
      "</svg>"
    );
  }

  function stepItem(icon, title, detail) {
    return (
      "<li>" +
      '<span class="install-icon" aria-hidden="true">' +
      icon +
      "</span>" +
      "<span><strong>" +
      title +
      "</strong><small>" +
      detail +
      "</small></span>" +
      "</li>"
    );
  }

  function safariBody() {
    return (
      '<p class="install-lead">Tres toques y Ale Nails queda en tu pantalla de inicio, lista para abrir entre turno y turno.</p>' +
      '<ol class="install-steps">' +
      stepItem(
        svgShare(),
        "1. Tocá el botón Compartir",
        "Es el cuadrado con la flecha hacia arriba, en la barra inferior de Safari.",
      ) +
      stepItem(
        svgAddHome(),
        "2. Bajá y tocá Agregar a pantalla de inicio",
        "El ícono es un cuadrado redondeado con un +.",
      ) +
      stepItem(
        svgCheck(),
        "3. Tocá Agregar arriba a la derecha ¡y listo!",
        "Ale Nails queda como una app, sin la barra de Safari.",
      ) +
      "</ol>" +
      '<div class="sheet-actions">' +
      '<button class="btn btn-primary btn-block" type="button" data-ios-install-dismiss="1">Entendido</button>' +
      '<button class="btn btn-secondary btn-block" type="button" data-ios-install-dismiss="1">Ahora no</button>' +
      "</div>"
    );
  }

  function otherBrowserBody() {
    return (
      '<p class="install-lead">En este navegador no se puede agregar Ale Nails a la pantalla de inicio. Abrí el enlace en <strong>Safari</strong> para instalarla.</p>' +
      '<div class="install-manual">' +
      '<span class="install-icon" aria-hidden="true">' +
      svgSafari() +
      "</span>" +
      "<span>Copiá el enlace, abrí Safari y pegalo.</span>" +
      "</div>" +
      '<div class="sheet-actions">' +
      '<button class="btn btn-primary btn-block" type="button" data-ios-copy-link="1">Copiar enlace</button>' +
      '<p class="ios-copy-status" data-ios-copy-status hidden></p>' +
      "</div>" +
      '<p class="ios-install-reminder">Abrí Safari, pegá el enlace y tocá Compartir → Agregar a pantalla de inicio.</p>' +
      '<div class="sheet-actions">' +
      '<button class="btn btn-secondary btn-block" type="button" data-ios-install-dismiss="1">Ahora no</button>' +
      "</div>"
    );
  }

  function closeSheet() {
    var overlay = document.getElementById(OVERLAY_ID);
    if (overlay) overlay.remove();
    document.removeEventListener("keydown", onKeydown);
  }

  function dismissSheet() {
    rememberDismissed();
    closeSheet();
  }

  function onKeydown(event) {
    if (event.key === "Escape") dismissSheet();
  }

  function copyCurrentLink(button) {
    var url = window.location.href;
    var status = document.querySelector("[data-ios-copy-status]");

    function showCopied() {
      if (!status) return;
      status.hidden = false;
      status.textContent = "¡Enlace copiado!";
      if (button) button.textContent = "Copiar enlace";
    }

    function fallbackCopy() {
      var area = document.createElement("textarea");
      area.value = url;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        showCopied();
      } catch (err) {
        if (status) {
          status.hidden = false;
          status.textContent = "Copiá el enlace de la barra de direcciones.";
        }
      }
      area.remove();
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(showCopied).catch(fallbackCopy);
      return;
    }
    fallbackCopy();
  }

  function showSheet() {
    if (document.getElementById(OVERLAY_ID)) return;
    injectStyles();

    var overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.className = "overlay install-overlay ios-install-overlay";
    overlay.setAttribute("role", "presentation");
    overlay.innerHTML =
      '<div class="sheet install-sheet" role="dialog" aria-modal="true" aria-labelledby="ios-install-title">' +
      '<div class="sheet-handle"></div>' +
      '<div class="sheet-head">' +
      "<div>" +
      '<p class="install-kicker">Pantalla de inicio</p>' +
      '<h2 id="ios-install-title">Instalá Ale Nails</h2>' +
      "</div>" +
      '<button class="sheet-close" type="button" data-ios-install-dismiss="1" aria-label="Cerrar">Cerrar</button>' +
      "</div>" +
      (isIOSSafari() ? safariBody() : otherBrowserBody()) +
      "</div>";

    overlay.addEventListener("click", function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-ios-install-dismiss]")) {
        dismissSheet();
        return;
      }
      var copyBtn = target.closest("[data-ios-copy-link]");
      if (copyBtn) copyCurrentLink(copyBtn);
    });

    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKeydown);
  }

  function hideReactInstallOverlay() {
    document.documentElement.classList.add("ale-ios-browser");
  }

  function bindManualInstall() {
    document.addEventListener(
      "click",
      function (event) {
        var target = event.target;
        if (!(target instanceof Element)) return;
        var button = target.closest("button");
        if (!button) return;
        if ((button.textContent || "").trim() !== "Instalar en mi celular") return;
        if (!isIOS() || isStandalone()) return;
        event.preventDefault();
        event.stopPropagation();
        showSheet();
      },
      true,
    );
  }

  function watchReactOverlay() {
    if (!window.MutationObserver) return;
    var observer = new MutationObserver(function () {
      if (!isIOS() || isStandalone()) return;
      var reactOverlay = document.querySelector(".install-overlay:not(.ios-install-overlay)");
      if (reactOverlay) showSheet();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function start() {
    if (!isIOS() || isStandalone()) return;
    hideReactInstallOverlay();
    injectStyles();
    bindManualInstall();
    watchReactOverlay();
    if (!wasDismissed()) showSheet();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
