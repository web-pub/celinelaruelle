/* Site de Céline Laruelle — V61
   © 2026 Hélène Laruelle. Tous droits réservés.
   PAGE CEB ET CE1D : « À lire sur le blog ».
   Montre les 3 derniers articles parus (date de parution passée), en priorité
   ceux des thèmes CEB, examens et méthode. Rien n'est affiché tant que la
   liste n'est pas prête (pas de « Chargement… »). Tout passe par esc(). */
(function () {
  var zone = document.getElementById('blogCebListe');
  if (!zone || typeof db === 'undefined') return;
  var versDate = function (v) { return !v ? null : (v.toDate ? v.toDate() : (typeof v.seconds === 'number' ? new Date(v.seconds * 1000) : new Date(v))); };
  var imageSure = function (v) { return (typeof v === 'string' && /^(assets\/[\w.\-]+|https:\/\/\S+)$/.test(v)) ? v : ''; };
  var ordre = { ceb: 0, examens: 1, stress: 1, methode: 2 };
  db.collection('blog_articles').where('publie', '==', true).get().then(function (snap) {
    var maintenant = new Date();
    var liste = snap.docs.map(function (d) { var a = d.data(); a.id = d.id; a._d = versDate(a.datePublication) || versDate(a.dateCreation); return a; })
      .filter(function (a) { return a._d && a._d <= maintenant; })
      .sort(function (a, b) {
        var pa = a.theme in ordre ? ordre[a.theme] : 3, pb = b.theme in ordre ? ordre[b.theme] : 3;
        return pa - pb || b._d - a._d;
      }).slice(0, 3);
    if (!liste.length) { zone.hidden = true; zone.classList.add('contenu-pret'); return; }
    zone.innerHTML = liste.map(function (a) {
      var lien = 'article.html?id=' + encodeURIComponent(a.id);
      var img = imageWebp(imageSure(a.image)) || 'assets/blog-defaut.webp';
      return '<a class="card blog-ceb-carte" href="' + esc(lien) + '">' +
        '<img src="' + esc(img) + '" alt="" width="168" height="88" loading="lazy">' +
        '<span class="blog-ceb-texte"><span class="blog-item-date">' + esc(a.dateAffichage || '') + '</span>' +
        '<strong>' + esc(a.titre || '') + '</strong>' +
        '<span class="blog-ceb-resume">' + esc(a.enBref || '') + '</span>' +
        '<span class="blog-ceb-lire">Lire l\'article</span></span></a>';
    }).join('');
    zone.hidden = false;
    zone.classList.add('contenu-pret');
  }).catch(function () { zone.hidden = true; zone.classList.add('contenu-pret'); });
})();
