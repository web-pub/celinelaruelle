/* Site de Céline Laruelle — V45
   © 2026 Hélène Laruelle. Tous droits réservés.

   PAPILLON QUI S'ENVOLE dans les bandeaux du haut (même principe que les
   pattes qui marchent du site des Cabots).
   Un papillon part du bas du bandeau et monte vers le haut de la page en
   battant des ailes. Derrière lui, un trait en pointillés se dessine, puis
   tout s'efface et le vol recommence (cycle de 8 s, animation SVG).
   Sans JavaScript, le papillon fixe du bandeau reste en place.
   Si le visiteur a demandé moins d'animations à son appareil : papillon
   posé en haut du trajet, sans mouvement. */
(function () {
  var bandeaux = document.querySelectorAll('header.hero');
  if (!bandeaux.length) return;
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var TRAJET = 'M48 348 C 130 318, 30 262, 104 222 S 214 176, 168 128 S 196 46, 262 30';
  var CYCLE = '8s';
  /* Le vol occupe 70 % du cycle, puis tout s'efface. */
  var TEMPS = '0;0.7;1';

  /* Papillon dessiné tête vers la droite (axe x) : il s'oriente seul sur le trajet. */
  function ailes(battre) {
    var anim = function (debut) {
      return battre ? '<animateTransform attributeName="transform" type="scale" values="1 1;1 0.4;1 1" dur="0.32s" begin="' + debut + '" repeatCount="indefinite"/>' : '';
    };
    return '' +
      '<g class="aile aile-haut">' +
        '<path class="arriere" d="M0 0C-6-14-22-22-26-14S-14 2 0 0Z"/>' +
        '<path class="avant" d="M0 0C4-17 22-26 27-16S14 2 0 0Z"/>' + anim('0s') +
      '</g>' +
      '<g class="aile aile-bas">' +
        '<path class="arriere" d="M0 0C-6 14-22 22-26 14S-14-2 0 0Z"/>' +
        '<path class="avant" d="M0 0C4 17 22 26 27 16S14-2 0 0Z"/>' + anim('0s') +
      '</g>' +
      '<ellipse class="corps" cx="0" cy="0" rx="11" ry="2.6"/>' +
      '<path class="antennes" d="M10-1c4-3 7-6 9-8M10 1c4 3 7 6 9 8"/>';
  }

  var svg;
  if (calme) {
    svg = '<svg class="vol-papillon" viewBox="0 0 300 360" aria-hidden="true" focusable="false">' +
      '<path class="trace" d="' + TRAJET + '"/>' +
      '<g transform="translate(262 30) rotate(-14) scale(1.5)">' + ailes(false) + '</g></svg>';
  } else {
    svg = '<svg class="vol-papillon" viewBox="0 0 300 360" aria-hidden="true" focusable="false">' +
      '<defs><mask id="masqueVol" maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="360">' +
        '<path d="' + TRAJET + '" fill="none" stroke="#fff" stroke-width="8" pathLength="1" stroke-dasharray="1 1">' +
          '<animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="' + TEMPS + '" dur="' + CYCLE + '" repeatCount="indefinite"/>' +
        '</path></mask></defs>' +
      '<g mask="url(#masqueVol)"><path class="trace" d="' + TRAJET + '">' +
        '<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.72;0.9;1" dur="' + CYCLE + '" repeatCount="indefinite"/>' +
      '</path></g>' +
      '<g class="papillon-vole" opacity="0">' +
        '<animateMotion path="' + TRAJET + '" rotate="auto" keyPoints="0;1;1" keyTimes="' + TEMPS + '" calcMode="linear" dur="' + CYCLE + '" repeatCount="indefinite"/>' +
        '<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.06;0.7;0.82;1" dur="' + CYCLE + '" repeatCount="indefinite"/>' +
        '<g transform="scale(1.5)">' + ailes(true) + '</g>' +
      '</g></svg>';
  }

  bandeaux.forEach(function (b) {
    b.insertAdjacentHTML('beforeend', svg);
    b.classList.add('papillon-vivant');
  });
})();
