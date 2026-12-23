/* celinelaruelle — onglet Statistiques du super admin (V59).
   Lit le compteur de pages sans cookie (collection stats_vues, voir assets/compteur.js). */
const STATS_NOMS = {
  index: 'Accueil', 'qui-suis-je': 'Qui suis-je', accompagnement: 'Accompagnement', 'methode-de-travail': 'Méthode de travail',
  'confiance-en-soi': 'Confiance en soi', 'stress-examens': 'Stress des examens', 'devoirs-parents': 'Devoirs et parents',
  'ceb-ce1d': 'CEB et CE1D', livres: 'Livres', blog: 'Blog (liste)', contact: 'Contact', inscription: 'Inscription',
  '404': 'Page introuvable (404)', cgv: 'CGV', rgpd: 'RGPD', 'mentions-legales': 'Mentions légales'
};
const STATS_SOURCES = { google: 'Google', 'autre-moteur': 'Autre moteur de recherche', facebook: 'Facebook',
  instagram: 'Instagram', 'autre-site': 'Autre site', direct: 'Accès direct (lien, favori, adresse tapée)' };
function statsJour(d){ return new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Brussels' }).format(d); }
function statsNomPage(c){ return STATS_NOMS[c] || (c.startsWith('blog-') ? 'Article : ' + c.slice(5).replace(/-/g, ' ') : c); }
function statsTableau(titre, lignes, total){
  if(!lignes.length) return `<h3>${esc(titre)}</h3><p class="small-muted">Pas encore de chiffres.</p>`;
  return `<h3>${esc(titre)}</h3><div class="table-wrap"><table><thead><tr><th>Élément</th><th>Vues</th><th>Part</th></tr></thead><tbody>` +
    lignes.map(([nom, n]) => `<tr><td>${esc(nom)}</td><td>${n}</td><td>${total ? Math.round(n / total * 100) : 0}&nbsp;%</td></tr>`).join('') +
    '</tbody></table></div>';
}
async function chargerStats(){
  const zone = document.getElementById('statsZone');
  zone.innerHTML = '<p class="small-muted">Chargement…</p>';
  const jours = Number(document.getElementById('statsPeriode').value) || 30;
  const debut = statsJour(new Date(Date.now() - (jours - 1) * 864e5));
  try {
    const snap = await db.collection('stats_vues').where('jour', '>=', debut).get();
    const pages = {}, sources = {}, parJour = {};
    snap.forEach(d => {
      const { cle, n, jour } = d.data();
      if(typeof cle !== 'string' || typeof n !== 'number') return;
      if(cle.startsWith('p-')){ const c = cle.slice(2); pages[c] = (pages[c] || 0) + n; parJour[jour] = (parJour[jour] || 0) + n; }
      else if(cle.startsWith('s-')){ const c = cle.slice(2); sources[c] = (sources[c] || 0) + n; }
    });
    const total = Object.values(pages).reduce((a, b) => a + b, 0);
    const arrivees = Object.values(sources).reduce((a, b) => a + b, 0);
    const tri = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
    const lp = tri(pages).map(([c, n]) => [statsNomPage(c), n]);
    const la = lp.filter(l => l[0].startsWith('Article : '));
    const ls = tri(sources).map(([c, n]) => [STATS_SOURCES[c] || c, n]);
    const lj = Object.keys(parJour).sort().reverse().map(j => [j.split('-').reverse().join('/'), parJour[j]]);
    zone.innerHTML = `<p><strong>${total}</strong> pages vues · <strong>${arrivees}</strong> arrivées sur le site · <strong>${total && arrivees ? (total / arrivees).toFixed(1).replace('.', ',') : '0'}</strong> pages par arrivée</p>` +
      statsTableau('Pages les plus vues', lp.slice(0, 25), total) +
      statsTableau("D'où viennent les visiteurs", ls, arrivees) +
      statsTableau('Articles du blog les plus lus', la.slice(0, 15), total) +
      statsTableau('Vues par jour', lj, total);
    if(typeof etiqueterTableaux === 'function') etiqueterTableaux(zone);
  } catch(e) {
    zone.innerHTML = '<p class="small-muted">Statistiques indisponibles pour le moment.</p>';
  }
}
