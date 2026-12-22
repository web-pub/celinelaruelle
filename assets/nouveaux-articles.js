// Site Céline Laruelle — V50
// © 2026 Hélène Laruelle. Tous droits réservés.
// ==========================================================================
// POINT ROUGE « NOUVEL ARTICLE » (règle d'Hélène, même chose sur les 3 sites)
// --------------------------------------------------------------------------
// Espace membre : la tuile « Blog » porte un point rouge et un encart
// « Nouveau » s'affiche au-dessus des onglets quand un article est paru depuis
// la dernière visite du blog. Pages blog : on note la date de la visite.
// Seule donnée gardée : la date de la dernière visite, dans ce navigateur
// (localStorage), jamais envoyée ailleurs. Premier passage : seulement les
// articles des 14 derniers jours.
// ==========================================================================
(function () {
  const CLE = 'celine_blog_vu';
  const lire = () => { try { return localStorage.getItem(CLE) || ''; } catch (e) { return ''; } };
  const marquer = () => { try { localStorage.setItem(CLE, new Date().toISOString()); } catch (e) { /* stockage refusé */ } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  
  const tuile = document.getElementById('tabBlogLien');
  if (!tuile) { marquer(); return; } // page du blog ou d'un article

  tuile.addEventListener('click', marquer);

  (async () => {
    let articles = [];
    try {
      if (typeof db === 'undefined') return;
      const snap = await db.collection('blog_articles').where('publie', '==', true).get();
      const versDate = v => !v ? null : (v.toDate ? v.toDate() : (typeof v.seconds === 'number' ? new Date(v.seconds * 1000) : new Date(v)));
      const maintenant = new Date();
      articles = snap.docs.map(d => {
        const a = d.data();
        const resume = String(a.contenu || '').split(/\n/).map(l => l.trim()).filter(Boolean)[0] || '';
        return { id: d.id, titre: a.titre, enBref: resume, date: versDate(a.datePublication) || versDate(a.dateCreation) };
      }).filter(a => a.titre && a.date && !isNaN(a.date) && a.date <= maintenant)
        .sort((x, y) => y.date - x.date);
    } catch (e) { return; }
    const vu = lire();
    const seuil = vu ? new Date(vu) : new Date(Date.now() - 14 * 864e5);
    const nouveaux = articles.filter(a => a.date > seuil);
    tuile.classList.toggle('has-unread', nouveaux.length > 0);
    if (!nouveaux.length) return;
    const [premier, ...autres] = nouveaux;
    const encart = document.createElement('div');
    encart.className = 'encart-nouveau-blog';
    encart.innerHTML = `
      <span class="etiquette-nouveau">Nouveau sur le blog</span>
      <h3>${esc(premier.titre)}</h3>
      <p>${esc(premier.enBref.length > 220 ? premier.enBref.slice(0, 217) + '…' : premier.enBref)}</p>
      <a class="lien-lire" href="article.html?id=${encodeURIComponent(premier.id)}">Lire l'article</a>
      ${autres.length ? `<p class="encart-autres">Aussi paru depuis votre dernière visite : ${autres.slice(0, 3).map(a => `<a href="article.html?id=${encodeURIComponent(a.id)}">${esc(a.titre)}</a>`).join(', ')}</p>` : ''}`;
    encart.querySelectorAll('a').forEach(a => a.addEventListener('click', marquer));
    const zone = document.querySelector('main .tabs');
    if (zone) zone.before(encart);
  })();
})();
