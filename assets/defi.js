/* Site de Céline Laruelle — V61
   © 2026 Hélène Laruelle. Tous droits réservés.

   PAGE CEB ET CE1D 2027
   1. Comptes à rebours jusqu'aux épreuves (dates officielles enseignement.be).
   2. Défi du jour : un exercice CEB et un exercice CE1D par jour, à partir du
      21 mars 2027 (12 semaines avant les épreuves). Avant cette date, un
      exercice d'essai. V61 : 93 défis par niveau, un nouveau chaque jour
      jusqu'au jour de l'épreuve. Le jour est calculé à l'heure de Bruxelles :
      tout le monde voit le même défi le même jour, même en revenant 10 fois.
      Après la réponse : « Juste » ou « Faux », l'explication, un rappel de
      théorie, un lien vers Céline et un lien vers le blog.
      L'élève peut refaire les défis des jours passés (bouton précédent). V86 : pas de bouton
     suivant au défi du jour (demain n'est pas ouvert) ; il ne sert qu'à revenir vers aujourd'hui.
   RGPD : rien n'est envoyé. Les réponses sont gardées dans le navigateur
   (localStorage), sans nom ni identifiant. Tout le texte passe par textContent. */
(function () {
  var JOUR = 86400000;
  /* Date du jour à Bruxelles (même défi pour tous, quel que soit le fuseau de l'appareil). */
  function dateBruxelles() {
    try {
      var p = new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      var v = {}; p.forEach(function (x) { v[x.type] = x.value; });
      return new Date(+v.year, +v.month - 1, +v.day);
    } catch (e) { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  }
  var aujourdhui = dateBruxelles();

  /* ---------- 1. Comptes à rebours ---------- */
  function compte(id, dateTexte) {
    var el = document.getElementById(id);
    if (!el) return;
    var p = dateTexte.split('-');
    var cible = new Date(+p[0], +p[1] - 1, +p[2]);
    var n = Math.round((cible - aujourdhui) / JOUR);
    el.textContent = n > 0 ? String(n) : '0';
    if (n <= 0) el.parentNode.querySelector('.ceb-libelle').firstChild.textContent = 'Épreuves commencées ';
  }
  compte('jCe1d', '2027-06-18');
  compte('jCeb', '2027-06-21');

  /* ---------- 2. Défi du jour ---------- */
  var zone = document.getElementById('defiZone');
  if (!zone) return;
  var carte = document.getElementById('defiCarte');
  var btnPrec = document.getElementById('defiPrec');
  var btnSuiv = document.getElementById('defiSuiv');
  var scoreEl = document.getElementById('defiScore');
  var donnees = null, niveau = 'CEB', position = 0, maxOuvert = 0, essai = false, debutDefis = null;

  function lire() { try { return JSON.parse(localStorage.getItem('defiCeb') || '{}') || {}; } catch (e) { return {}; } }
  function ecrire(o) { try { localStorage.setItem('defiCeb', JSON.stringify(o)); } catch (e) { /* navigation privée */ } }

  function el(tag, cls, texte) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texte != null) e.textContent = texte;
    return e;
  }

  function calculer() {
    var liste = donnees[niveau];
    var p = donnees.debut.split('-');
    var debut = new Date(+p[0], +p[1] - 1, +p[2]);
    debutDefis = debut;
    var jours = Math.round((aujourdhui - debut) / JOUR);
    essai = jours < 0;
    maxOuvert = essai ? 0 : Math.min(jours, 1000);
    position = maxOuvert;
    return liste;
  }

  function montrer(b, oui) {
    b.disabled = !oui;
    b.style.visibility = oui ? 'visible' : 'hidden';
    b.setAttribute('aria-hidden', oui ? 'false' : 'true');
  }

  /* Date du défi n° position (jour 0 = date de début), ex. « lundi 22 mars ». */
  function dateDuDefi(pos) {
    var d = new Date(debutDefis.getFullYear(), debutDefis.getMonth(), debutDefis.getDate() + pos);
    return d.toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function score() {
    var r = lire()[niveau] || {};
    var cles = Object.keys(r);
    var bons = cles.filter(function (k) { return r[k] === 1; }).length;
    scoreEl.textContent = cles.length ? bons + ' bonne' + (bons > 1 ? 's' : '') + ' réponse' + (bons > 1 ? 's' : '') + ' sur ' + cles.length : '';
  }

  function afficher() {
    var liste = donnees[niveau];
    var idx = position % liste.length;
    var ex = liste[idx];
    carte.textContent = '';
    var entete = el('p', 'defi-entete');
    var titre = essai ? 'Exercice d\'essai' : (position === maxOuvert ? 'Défi du jour' : 'Défi du ' + dateDuDefi(position));
    entete.appendChild(el('span', 'defi-badge', titre));
    entete.appendChild(el('span', 'defi-matiere', niveau + ' · ' + ex.m));
    carte.appendChild(entete);
    if (essai) carte.appendChild(el('p', 'small-muted', 'Le défi du jour démarre le 21 mars 2027, douze semaines avant les épreuves. En attendant, voici un exercice d\'essai.'));
    carte.appendChild(el('p', 'defi-question', ex.q));
    var choix = el('div', 'defi-choix');
    var deja = (lire()[niveau] || {})[idx];
    ex.c.forEach(function (texte, i) {
      var b = el('button', 'defi-reponse', texte);
      b.type = 'button';
      b.addEventListener('click', function () { repondre(i, ex, idx, choix); });
      choix.appendChild(b);
    });
    carte.appendChild(choix);
    if (deja != null) carte.appendChild(el('p', 'small-muted', 'Vous avez déjà répondu à ce défi. Vous pouvez le refaire.'));
    /* V86 : « précédent » ouvre les défis des jours passés ; « suivant » n'existe pas
       au défi du jour (demain n'est pas encore ouvert), il sert seulement à revenir
       vers aujourd'hui après être allé en arrière. Boutons masqués, pas seulement grisés. */
    montrer(btnPrec, position > 0);
    montrer(btnSuiv, position < maxOuvert);
    score();
  }

  function repondre(i, ex, idx, choix) {
    var boutons = choix.querySelectorAll('button');
    boutons.forEach(function (b, j) {
      b.disabled = true;
      if (j === ex.r) b.classList.add('juste');
      else if (j === i) b.classList.add('faux');
    });
    var bon = i === ex.r;
    var r = lire();
    r[niveau] = r[niveau] || {};
    r[niveau][idx] = bon ? 1 : 0;
    ecrire(r);
    var expl = el('div', 'defi-explication ' + (bon ? 'ok' : 'ko'));
    expl.appendChild(el('strong', 'defi-verdict', bon ? 'Juste !' : 'Faux.'));
    if (!bon) expl.appendChild(el('p', 'defi-bonne', 'La bonne réponse : ' + ex.c[ex.r]));
    expl.appendChild(el('p', null, ex.e));
    carte.appendChild(expl);
    if (ex.t) {
      var rappel = el('div', 'defi-rappel');
      rappel.appendChild(el('strong', null, 'Rappel'));
      rappel.appendChild(el('p', null, ex.t));
      carte.appendChild(rappel);
    }
    var aide = el('p', 'defi-aide');
    aide.appendChild(document.createTextNode('Une matière coince ? '));
    var lien = el('a', null, 'Besoin d\'aide ? Contactez Céline');
    lien.href = 'contact.html';
    aide.appendChild(lien);
    aide.appendChild(document.createTextNode(' Envie d\'aller plus loin ? '));
    var blog = el('a', null, 'Lisez les articles du blog');
    blog.href = '#blog-ceb';
    aide.appendChild(blog);
    carte.appendChild(aide);
    score();
  }

  zone.querySelectorAll('.defi-onglet').forEach(function (o) {
    o.addEventListener('click', function () {
      zone.querySelectorAll('.defi-onglet').forEach(function (x) { x.classList.remove('actif'); x.setAttribute('aria-selected', 'false'); });
      o.classList.add('actif'); o.setAttribute('aria-selected', 'true');
      niveau = o.getAttribute('data-niveau') === 'CE1D' ? 'CE1D' : 'CEB';
      calculer(); afficher();
    });
  });
  btnPrec.addEventListener('click', function () { if (position > 0) { position--; afficher(); } });
  btnSuiv.addEventListener('click', function () { if (position < maxOuvert) { position++; afficher(); } });

  fetch('assets/defis-ceb-ce1d.json?v=V86').then(function (r) { return r.json(); }).then(function (d) {
    donnees = d; calculer(); afficher();
  }).catch(function () {
    carte.textContent = 'Le défi n\'a pas pu être chargé. Rechargez la page dans un instant.';
  });
})();
