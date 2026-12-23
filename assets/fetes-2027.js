/* Bannière « Joyeux Noël et bonne année 2027 » : retirée d'elle-même le 03/01/2027 à 23 h (heure belge).
   Lancé dans le <head>, avant l'affichage : aucun saut. */
(function () { if (Date.now() >= Date.UTC(2027, 0, 3, 22, 0, 0)) document.documentElement.classList.add('fin-fetes'); })();
/* V76 : la carte tourne toute seule (un peu plus vite que le livre), plus lentement quand une face est lisible.
   Arrêt si l'onglet est caché ; immobile si l'appareil demande moins d'animations. */
document.addEventListener('DOMContentLoaded', function () {
  if (document.documentElement.classList.contains('fin-fetes')) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var cartes = [].slice.call(document.querySelectorAll('.banniere-flip .flip-inner'));
  if (!cartes.length) return;
  var angle = 0, avant = performance.now();
  (function tourne(t) {
    var dt = Math.min(t - avant, 50); avant = t;
    if (document.visibilityState === 'visible') {
      var s = Math.abs(Math.sin(angle * Math.PI / 180));
      angle = (angle + dt * 0.012 * (0.35 + 1.65 * s)) % 360;
      cartes.forEach(function (c) { c.style.transform = 'rotateX(-4deg) rotateY(' + angle.toFixed(2) + 'deg)'; });
    }
    requestAnimationFrame(tourne);
  })(avant);
});
