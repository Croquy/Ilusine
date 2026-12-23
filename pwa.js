// Îlusine : service worker, compensation du mode « site pour ordinateur » de Brave, rechargement de la dernière version.
// Repris de My-Tools/pwa.js (sans l'accueil ni le bouton Installer).
(function () {
  if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  // Brave « site pour ordinateur » : page rendue sur ~980 px puis réduite. On recompense par un zoom sur <body>
  // (jeu-mobile.js en tient compte pour les hauteurs : jamais de 100vh).
  function zoom() {
    var sw = Math.min(screen.width, screen.height) || 0, b = document.body;
    if (!b) return;
    b.style.zoom = matchMedia('(pointer:coarse)').matches && sw && innerWidth > sw * 1.4 ? (innerWidth / sw).toFixed(3) : '';
  }
  addEventListener('DOMContentLoaded', zoom); addEventListener('resize', zoom);
  var MT = window.MT = {};
  var ABSENCE = 15 * 60 * 1000, jour = new Date().toDateString(), parti = 0;
  MT.refresh = function () {
    try { if (typeof window.sauver === 'function') window.sauver(); } catch (e) {}
    var go = function () { location.reload(); };
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).catch(function () {}).then(go, go);
    else go();
  };
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { parti = Date.now(); try { window.sauver && window.sauver(); } catch (e) {} return; }
    if ((parti && Date.now() - parti > ABSENCE) || new Date().toDateString() !== jour) MT.refresh();
  });
})();
