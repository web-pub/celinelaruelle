// celinelaruelle — compteur de pages sans cookie
// =====================================================================
// RÈGLE FIXE D'HÉLÈNE (V59) : compteur de pages SANS cookie.
// Une page vue ajoute +1 au compteur du jour pour cette page, et +1 pour
// la provenance (Google, Facebook, direct…) à l'arrivée sur le site.
// Rien n'est écrit sur l'appareil du visiteur (ni cookie, ni stockage
// local), aucune adresse IP ni identifiant n'est enregistré.
// Collection Firestore "stats_vues" : documents « AAAA-MM-JJ__cle »,
// champs n, jour, cle. Lecture réservée au super admin.
// =====================================================================
(function () {
  var PROJET = 'celinelaruellecoach';
  var CLE_API = 'AIzaSyBlQocbjltMD6x-JZsRVQoEuYIfqOJmbPU';
  try {
    if (navigator.webdriver || !/github\.io$/.test(location.hostname)) return;
    var chemin = location.pathname.replace(/^\/celinelaruelle\//i, '').replace(/^\//, '');
    var page = chemin.replace(/\.html$/, '').replace(/\//g, '-') || 'index';
    if (page === 'article') {
      var s = new URLSearchParams(location.search).get('id') || '';
      page = 'blog-' + s;
    }
    page = page.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 85);
    if (!page || /^(admin|membre|super|login|googleba32b5e5b6a34871)$/.test(page)) return;
    var cles = ['p-' + page];
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
    if (ref !== location.hostname) {
      var src = !ref ? 'direct'
        : /(^|\.)google\./.test(ref) ? 'google'
        : /bing\.|duckduckgo|ecosia|qwant|yahoo/.test(ref) ? 'autre-moteur'
        : /facebook\.|fb\.|messenger/.test(ref) ? 'facebook'
        : /instagram\./.test(ref) ? 'instagram'
        : 'autre-site';
      cles.push('s-' + src);
    }
    var d = new Date();
    var jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(d);
    var base = 'projects/' + PROJET + '/databases/(default)/documents/stats_vues/';
    var writes = cles.map(function (c) {
      return {
        update: { name: base + jour + '__' + c, fields: { jour: { stringValue: jour }, cle: { stringValue: c } } },
        updateMask: { fieldPaths: ['jour', 'cle'] },
        updateTransforms: [{ fieldPath: 'n', increment: { integerValue: '1' } }]
      };
    });
    fetch('https://firestore.googleapis.com/v1/projects/' + PROJET + '/databases/(default)/documents:commit?key=' + CLE_API, {
      method: 'POST', keepalive: true, credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: writes })
    }).catch(function () {});
  } catch (e) {}
})();
