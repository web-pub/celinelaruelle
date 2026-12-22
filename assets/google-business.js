/* Site de Céline Laruelle — V49
   © 2026 Hélène Laruelle. Tous droits réservés.

   PUBLICATION GOOGLE BUSINESS DE LA SEMAINE (Super Admin seul)
   Chaque dimanche à 20 h 30, un nouvel article paraît sur le blog. Ce module
   prépare le texte de la publication Google Business à partir du dernier article
   paru : il n'y a plus qu'à copier, coller sur la fiche et cliquer « C'est publié ».
   Un bandeau le rappelle tant que le dernier article paru n'est pas publié.
   Aucune connexion à Google depuis le site : tout reste manuel et gratuit.
   Suivi enregistré dans config/googleBusiness (dernierArticlePublie, datePublication).
   Modèle : assets/google-business.js du site des Cabots. */

const GB_LIEN_FICHE = 'https://business.google.com/';
const GB_SITE = 'https://web-pub.github.io/celinelaruelle/';
const gbDate = v => !v ? null : (v.toDate ? v.toDate() : (typeof v.seconds === 'number' ? new Date(v.seconds * 1000) : new Date(v)));

async function gbDernierArticle() {
  const snap = await db.collection('blog_articles').where('publie', '==', true).get();
  const maintenant = new Date();
  const parus = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .map(a => ({ ...a, quand: gbDate(a.datePublication) || gbDate(a.dateCreation) }))
    .filter(a => a.quand && a.quand <= maintenant)
    .sort((a, b) => b.quand - a.quand);
  return parus[0] || null;
}

/* Texte prêt à coller : moins de 1 500 caractères (limite de Google). */
function gbTexte(a) {
  const resume = String(a.enBref || a.contenu || '').replace(/\s+/g, ' ').trim();
  const court = resume.length > 600 ? resume.slice(0, 600).replace(/\s\S*$/, '') + '…' : resume;
  return `Nouvel article sur le blog : ${a.titre}\n\n${court}\n\n` +
    `L'article complet est sur le site : ${GB_SITE}article.html?id=${encodeURIComponent(a.id)}\n\n` +
    `Céline Laruelle, coach scolaire à Huy. Accompagnement sur rendez-vous : prenez contact via le site.`;
}

async function initGoogleBusiness() {
  const zone = document.getElementById('gbpPublication');
  if (!zone) return;
  let a = null;
  try { a = await gbDernierArticle(); } catch (e) { zone.querySelector('#gbpEtat').textContent = 'Lecture des articles impossible : ' + (e.code || e.message); return; }
  if (!a) { zone.querySelector('#gbpEtat').textContent = 'Aucun article paru pour le moment.'; return; }
  let dejaFait = false;
  try {
    const s = await db.collection('config').doc('googleBusiness').get();
    dejaFait = s.exists && s.data().dernierArticlePublie === a.id;
  } catch (e) { /* sans importance : on considère « pas encore publié » */ }

  const $ = id => document.getElementById(id);
  $('gbpTitre').textContent = `${a.titre} (paru le ${a.quand.toLocaleDateString('fr-BE')})`;
  $('gbpTexte').value = gbTexte(a);
  $('gbpNb').textContent = $('gbpTexte').value.length + ' / 1 500 caractères';
  $('gbpEtat').textContent = dejaFait ? 'Déjà publié sur la fiche Google.' : 'Pas encore publié sur la fiche Google.';
  $('gbpLien').href = GB_LIEN_FICHE;

  $('btnGbpCopier').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('gbpTexte').value);
      $('gbpEtat').textContent = 'Texte copié. Sur la fiche : « Ajouter une mise à jour », coller, puis bouton « En savoir plus » avec le lien de l\'article.';
    } catch (e) {
      $('gbpTexte').select();
      $('gbpEtat').textContent = 'Copie automatique impossible : le texte est sélectionné, faites Ctrl+C.';
    }
  });
  $('btnGbpFait').addEventListener('click', async () => {
    try {
      await db.collection('config').doc('googleBusiness').set({
        dernierArticlePublie: a.id,
        datePublication: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      $('gbpEtat').textContent = 'Noté comme publié.';
      document.getElementById('bandeauGbp')?.remove();
    } catch (e) { $('gbpEtat').textContent = 'Enregistrement impossible : ' + (e.code || e.message); }
  });

  if (!dejaFait) {
    const bandeau = document.createElement('div');
    bandeau.id = 'bandeauGbp';
    bandeau.className = 'alert alert-ok';
    bandeau.style.cssText = 'margin:0 0 14px; display:flex; gap:10px; align-items:center; flex-wrap:wrap;';
    const t = document.createElement('span');
    t.textContent = 'Nouvel article du blog : la publication Google Business de la semaine est prête.';
    const b = document.createElement('button');
    b.className = 'btn btn-sm'; b.type = 'button'; b.textContent = 'Voir le texte';
    b.addEventListener('click', () => { activerOnglet('blog'); zone.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    bandeau.append(t, b);
    const barre = document.querySelector('.tabs');
    if (barre) barre.before(bandeau);
  }
}
