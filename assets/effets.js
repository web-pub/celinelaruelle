/* Site de Céline Laruelle — V47
   © 2026 Hélène Laruelle. Tous droits réservés.

   EFFETS GRAPHIQUES (choisis par Hélène le 22/12/2026 sur la page de démo) :
   1. Livre en 3D      : la couverture devient un vrai livre (tranche, pages, dos)
                         qui tourne doucement ; on le fait pivoter en le tirant.
   2. Chemin des étapes : « Comment ça se passe ? » (accueil) — un chemin en
                         pointillés se dessine au défilement, un papillon le suit
                         et allume chaque étape.
   3. Photo en relief  : les calques autour de la photo bougent à des vitesses
                         différentes (souris sur ordinateur, défilement sur téléphone).
   4. Envol de papillons : window.envolPapillons(bouton), appelé quand une demande
                         est bien envoyée (inscription, devenir membre).

   Tout est en SVG et CSS, sans bibliothèque ni service extérieur.
   Si le visiteur a demandé moins d'animations à son appareil : rien ne bouge
   (livre posé de trois quarts, chemin entier, pas d'envol). */
(function () {
  var calme = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------- 1. Livre en 3D ---------- */
  var DOS_LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#B4482A"/>' +
    '<path d="M32 33C27 22 16 17 13 23s5 13 19 10zM32 33C37 22 48 17 51 23s-5 13-19 10zM32 33c-4 6-9 13-6 15s6-6 6-15zM32 33c4 6 9 13 6 15s-6-6-6-15z" fill="#F7F0E4"/></svg>';

  function faireLivre(img) {
    if (img.dataset.livre3d) return;
    img.dataset.livre3d = '1';
    var parent = img.parentNode;
    var boite = document.createElement('div');
    boite.className = 'livre3d';
    /* 4e de couverture : la vraie photo pour le livre de Céline, sinon le logo. */
    var dos = img.dataset.dos || (/mauvaise volont/i.test(img.alt || '') ? 'assets/livre-dos.webp' : '');
    var dosHtml = dos && /^assets\/[\w.-]+\.webp$/.test(dos)
      ? '<img class="l3-dos-img" src="' + dos + '" alt="" width="720" height="960" loading="lazy" draggable="false">'
      : DOS_LOGO;
    boite.innerHTML = '<div class="l3"><div class="l3-couv"></div><div class="l3-dos' + (dos ? ' l3-dos-photo' : '') + '">' + dosHtml + '</div>' +
      '<div class="l3-tranche"><span>Céline Laruelle</span></div><div class="l3-pages"></div><div class="l3-haut"></div><div class="l3-bas"></div></div>';
    parent.insertBefore(boite, img);
    boite.querySelector('.l3-couv').appendChild(img);
    if (parent.classList) parent.classList.add('avec-livre3d');

    var l3 = boite.querySelector('.l3');
    function taille() { boite.style.setProperty('--w', boite.clientWidth + 'px'); }
    taille();
    if (window.ResizeObserver) { var roLivre = new ResizeObserver(taille); roLivre.observe(boite); }
    var ry = -26, tire = false, bouge = false, x0 = 0, ry0 = 0, pause = 0;
    function poser() {
      l3.style.transform = 'rotateX(-5deg) rotateY(' + ry + 'deg)';
      /* L'ombre au sol suit le livre : largeur et décalage selon l'angle. */
      var a = ry * Math.PI / 180, c = Math.abs(Math.cos(a)), sn = Math.sin(a);
      var larg = 0.84 * c + 0.16 * Math.abs(sn);
      boite.style.setProperty('--ombre-l', (larg * 100).toFixed(1) + '%');
      boite.style.setProperty('--ombre-x', (sn * -6).toFixed(1) + '%');
    }
    poser();
    if (!calme) {
      (function tourne() {
        if (!tire && performance.now() > pause && document.visibilityState === 'visible') { ry += 0.12; poser(); }
        requestAnimationFrame(tourne);
      })();
    }
    boite.addEventListener('pointerdown', function (e) {
      tire = true; bouge = false; x0 = e.clientX; ry0 = ry;
    });
    window.addEventListener('pointermove', function (e) {
      if (!tire) return;
      var dx = e.clientX - x0;
      if (Math.abs(dx) > 6) bouge = true;
      if (bouge) { ry = ry0 + dx * 0.6; poser(); }
    });
    window.addEventListener('pointerup', function () {
      if (tire) { tire = false; pause = performance.now() + 2500; }
    });
    /* Un livre qu'on vient de faire tourner ne suit pas le lien. */
    boite.addEventListener('click', function (e) { if (bouge) { e.preventDefault(); bouge = false; } }, true);
    boite.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }
  function chercherLivres() {
    document.querySelectorAll('.livre-couverture img, img.livre-cover').forEach(faireLivre);
  }
  chercherLivres();
  /* La page Livres affiche ses livres après chargement depuis la base. */
  var liste = document.getElementById('listeLivresPublic');
  if (liste) new MutationObserver(chercherLivres).observe(liste, { childList: true, subtree: true });

  /* ---------- 2. Chemin des étapes ---------- */
  var etapesOl = document.querySelector('.section-brune .etapes');
  if (etapesOl) {
    var etapes = [].slice.call(etapesOl.querySelectorAll('.etape'));
    etapesOl.classList.add('chemin-actif');
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'chemin-svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><mask id="masqueChemin" maskUnits="userSpaceOnUse" x="-100" y="-100" width="4000" height="4000">' +
      '<path id="masqueCheminTrait" fill="none" stroke="#fff" stroke-width="16"/></mask></defs>' +
      '<path class="chemin-fond"/><path class="chemin-trait" mask="url(#masqueChemin)"/>' +
      '<g class="chemin-pap"><g class="chemin-pap-rot">' +
        '<path d="M0 0C-6-14-22-22-26-14S-14 2 0 0Z" class="ar"/><path d="M0 0C4-17 22-26 27-16S14 2 0 0Z" class="av"/>' +
        '<path d="M0 0C-6 14-22 22-26 14S-14-2 0 0Z" class="ar"/><path d="M0 0C4 17 22 26 27 16S14-2 0 0Z" class="av"/>' +
        '<ellipse rx="11" ry="2.6" class="co"/></g></g>';
    etapesOl.insertBefore(svg, etapesOl.firstChild);
    var fond = svg.querySelector('.chemin-fond'), trait = svg.querySelector('.chemin-trait');
    var masque = svg.querySelector('#masqueCheminTrait'), pap = svg.querySelector('.chemin-pap'), papRot = svg.querySelector('.chemin-pap-rot');
    var longueur = 1;

    function dessiner() {
      var r0 = etapesOl.getBoundingClientRect();
      var pts = etapes.map(function (el) {
        var n = el.querySelector('.etape-num') || el;
        var b = n.getBoundingClientRect();
        return [b.left - r0.left + b.width / 2, b.top - r0.top + b.height / 2];
      });
      var d = 'M' + pts[0][0] + ' ' + pts[0][1];
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1];
        if (Math.abs(dx) > Math.abs(dy)) {
          /* Étapes côte à côte : une vague entre les pastilles */
          var v = (i % 2 ? -1 : 1) * 18;
          d += ' C ' + (a[0] + dx / 3) + ' ' + (a[1] + v) + ', ' + (a[0] + 2 * dx / 3) + ' ' + (b[1] - v) + ', ' + b[0] + ' ' + b[1];
        } else {
          /* Étapes l'une sous l'autre : une courbe douce dans la marge */
          var w = (i % 2 ? 1 : -1) * 14;
          d += ' C ' + (a[0] + w) + ' ' + (a[1] + dy / 3) + ', ' + (b[0] + w) + ' ' + (a[1] + 2 * dy / 3) + ', ' + b[0] + ' ' + b[1];
        }
      }
      fond.setAttribute('d', d); trait.setAttribute('d', d); masque.setAttribute('d', d);
      longueur = trait.getTotalLength() || 1;
      avancer();
    }
    /* Le papillon glisse vers la position visée (pas de saut au défilement). */
    var tVise = 0, tActuel = 0, enCours = false;
    function viser() {
      var r = etapesOl.getBoundingClientRect(), h = window.innerHeight;
      /* 0 quand le haut des étapes arrive aux 85 % de l'écran, 1 quand leur bas atteint les 75 %. */
      var t = calme ? 1 : (h * 0.85 - r.top) / (r.height + h * 0.1);
      tVise = Math.max(0, Math.min(1, t));
      if (!enCours) { enCours = true; requestAnimationFrame(pas); }
    }
    function pas() {
      tActuel += (tVise - tActuel) * (calme ? 1 : 0.12);
      if (Math.abs(tVise - tActuel) < 0.001) tActuel = tVise;
      poser(tActuel);
      if (tActuel !== tVise) requestAnimationFrame(pas); else enCours = false;
    }
    function poser(t) {
      var L = longueur * t;
      masque.style.strokeDasharray = L + ' ' + (longueur + 1);
      var p = trait.getPointAtLength(Math.max(0.5, L)), q = trait.getPointAtLength(Math.max(0, L - 3));
      pap.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
      var angle = L > 3 ? Math.atan2(p.y - q.y, p.x - q.x) * 180 / Math.PI : 0;
      papRot.setAttribute('transform', 'rotate(' + angle + ') scale(1.15)');
      pap.style.opacity = t > 0.01 ? 1 : 0;
      etapes.forEach(function (el, i) {
        el.classList.toggle('etape-vue', t >= i / (etapes.length - 1) - 0.03);
      });
    }
    function avancer() { viser(); }
    if (window.ResizeObserver) { var roChemin = new ResizeObserver(dessiner); roChemin.observe(etapesOl); }
    else window.addEventListener('resize', dessiner);
    window.addEventListener('scroll', avancer, { passive: true });
    dessiner();
  }

  /* ---------- 3. Photo en relief ---------- */
  if (!calme) {
    document.querySelectorAll('.hero-photo-wrap').forEach(function (cadre) {
      cadre.classList.add('relief-actif');
      function poser(px, py) { cadre.style.setProperty('--rx', px.toFixed(3)); cadre.style.setProperty('--ry', py.toFixed(3)); }
      cadre.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = cadre.getBoundingClientRect();
        poser((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
      });
      cadre.addEventListener('pointerleave', function () { poser(0, 0); });
      if (!(window.matchMedia && matchMedia('(hover: hover)').matches)) {
        window.addEventListener('scroll', function () {
          var r = cadre.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) return;
          poser(0, Math.max(-0.6, Math.min(0.6, (r.top + r.height / 2) / window.innerHeight - 0.5)));
        }, { passive: true });
      }
    });
  }

  /* ---------- 4. Envol de papillons ---------- */
  var COULEURS = [['#B4482A', '#E3A72F'], ['#E3A72F', '#F2C4B3'], ['#963A21', '#F2C4B3']];
  window.envolPapillons = function (depuis) {
    if (calme || !depuis || !depuis.getBoundingClientRect) return;
    var b = depuis.getBoundingClientRect();
    for (var i = 0; i < 14; i++) {
      var c = COULEURS[i % 3];
      var s = document.createElementNS(SVGNS, 'svg');
      s.setAttribute('viewBox', '-30 -30 60 60');
      s.setAttribute('class', 'envol-pap');
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<g><path d="M0-2C-8-20-28-27-28-12S-10 4 0-2Z" fill="' + c[0] + '"/><path d="M0-2C8-20 28-27 28-12S10 4 0-2Z" fill="' + c[0] + '"/>' +
        '<path d="M0 2C-6 12-22 24-23 14S-10 2 0 2Z" fill="' + c[1] + '"/><path d="M0 2C6 12 22 24 23 14S10 2 0 2Z" fill="' + c[1] + '"/>' +
        '<ellipse ry="11" rx="2.6" fill="#2B2622"/></g>';
      s.style.left = (b.left + b.width / 2 - 23) + 'px';
      s.style.top = (b.top - 10) + 'px';
      s.style.setProperty('--dx', (Math.random() * 520 - 260) + 'px');
      s.style.setProperty('--dy', -(240 + Math.random() * 360) + 'px');
      s.style.setProperty('--r', (Math.random() * 60 - 30) + 'deg');
      s.style.animationDelay = (i * 0.05) + 's';
      document.body.appendChild(s);
      setTimeout(function (el) { return function () { el.remove(); }; }(s), 3300);
    }
  };
})();
