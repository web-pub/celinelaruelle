/* Bannière « Joyeux Noël et bonne année 2027 » : retirée d'elle-même le 03/01/2027 à 23 h (heure belge).
   Lancé dans le <head>, avant l'affichage : aucun saut. */
(function () { if (Date.now() >= Date.UTC(2027, 0, 3, 22, 0, 0)) document.documentElement.classList.add('fin-fetes'); })();
/* V74 : la carte se retourne au toucher, à l'Entrée ou à l'Espace (le survol est géré en CSS). */
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('.banniere-flip').forEach(function (c) {
    function basculer() { var r = c.classList.toggle('retourne'); c.setAttribute('aria-pressed', r ? 'true' : 'false'); }
    c.addEventListener('click', function () { if (!(window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches)) basculer(); });
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); basculer(); } });
  });
});
