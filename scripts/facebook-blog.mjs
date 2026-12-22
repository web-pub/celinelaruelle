// ===================================================================
// Publication automatique des articles du blog sur la page Facebook
// de Céline + mise à jour du sitemap (V39).
// Lancé par .github/workflows/facebook-blog.yml (dimanche soir).
//
// - Lit les articles publiés dans Firestore (lecture publique, aucune clé secrète).
// - Ne garde que ceux dont la date de mise en ligne est passée.
// - Publie sur la page ceux qui ne sont pas encore dans facebook-publies.json :
//   photo de l'article + titre + « En bref » + lien.
// - Ajoute les articles en ligne au sitemap.xml.
// Secrets (GitHub > Settings > Secrets) : FB_PAGE_ID, FB_PAGE_TOKEN.
// Sans ces secrets, rien n'est publié sur Facebook (le sitemap est quand même mis à jour).
// Le jeton n'est jamais affiché dans les journaux.
// ===================================================================
import { readFile, writeFile } from 'node:fs/promises';

const PROJET = 'celinelaruellecoach';
// V49 : lecture publique sans clé (les règles Firestore autorisent la lecture des articles publiés ;
// la clé du site est limitée à son adresse depuis le 22/12/2026).
const SITE = 'https://web-pub.github.io/celinelaruelle/';
const VERSION_API = process.env.FB_API_VERSION || 'v23.0';
const ETAT = 'facebook-publies.json';
const MAX_PAR_PASSAGE = 2;                     // garde-fou : jamais plus de 2 publications d'un coup
const ESSAI = process.env.ESSAI_A_BLANC === 'true';

const valeur = c => c == null ? undefined : (c.stringValue ?? c.booleanValue ?? c.timestampValue ?? c.integerValue);

async function articlesPublies(){
  const url = `https://firestore.googleapis.com/v1/projects/${PROJET}/databases/(default)/documents:runQuery`;
  const corps = { structuredQuery: { from: [{ collectionId: 'blog_articles' }],
    where: { fieldFilter: { field: { fieldPath: 'publie' }, op: 'EQUAL', value: { booleanValue: true } } } } };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  if(!r.ok) throw new Error('Lecture Firestore impossible : HTTP ' + r.status);
  const lignes = await r.json();
  const maintenant = new Date();
  return lignes.filter(l => l.document).map(l => {
    const f = l.document.fields || {};
    return { id: l.document.name.split('/').pop(), titre: valeur(f.titre) || '', enBref: valeur(f.enBref) || '',
             contenu: valeur(f.contenu) || '', image: valeur(f.image) || '', date: valeur(f.datePublication) ? new Date(valeur(f.datePublication)) : null };
  }).filter(a => a.titre && a.date && a.date <= maintenant).sort((a, b) => a.date - b.date);
}

function texteFacebook(a){
  const resume = a.enBref || (a.contenu.replace(/\s+/g, ' ').slice(0, 220).replace(/\s\S*$/, '') + '…');
  return `${a.titre}\n\n${resume}\n\nL'article complet sur le blog :\n${SITE}article.html?id=${encodeURIComponent(a.id)}\n\nCéline Laruelle, coach scolaire à Huy, sur rendez-vous.`;
}

function imageAbsolue(img){
  if(/^https:\/\/\S+$/.test(img)) return img;
  if(/^assets\/[\w.\-]+$/.test(img)) return SITE + img;
  return SITE + 'assets/og-image.jpg';
}

async function publierSurFacebook(a){
  const pageId = process.env.FB_PAGE_ID, jeton = process.env.FB_PAGE_TOKEN;
  const params = new URLSearchParams({ url: imageAbsolue(a.image), caption: texteFacebook(a), published: 'true', access_token: jeton });
  const r = await fetch(`https://graph.facebook.com/${VERSION_API}/${encodeURIComponent(pageId)}/photos`, { method: 'POST', body: params });
  const rep = await r.json().catch(() => ({}));
  if(!r.ok || rep.error) throw new Error('Facebook a refusé la publication : ' + (rep.error?.message || ('HTTP ' + r.status)));
  return rep.post_id || rep.id;
}

async function majSitemap(articles){
  const xml = await readFile('sitemap.xml', 'utf8');
  const fixes = xml.split('\n').filter(l => l.includes('<url>') && !l.includes('article.html?id='));
  const jour = d => d.toISOString().slice(0, 10);
  const lignes = articles.map(a => `  <url><loc>${SITE}article.html?id=${encodeURIComponent(a.id)}</loc><lastmod>${jour(a.date)}</lastmod><priority>0.6</priority></url>`);
  const nouveau = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...fixes, ...lignes, '</urlset>', ''].join('\n');
  if(nouveau !== xml){ await writeFile('sitemap.xml', nouveau); console.log(`Sitemap mis à jour : ${articles.length} article(s).`); }
  else console.log('Sitemap déjà à jour.');
}

const articles = await articlesPublies();
console.log(`${articles.length} article(s) en ligne.`);
await majSitemap(articles);

let etat = { publies: {} };
try{ etat = JSON.parse(await readFile(ETAT, 'utf8')); }catch(e){ /* premier passage */ }
const aPublier = articles.filter(a => !etat.publies[a.id]).slice(-MAX_PAR_PASSAGE);

if(!aPublier.length){ console.log('Rien de nouveau à publier sur Facebook.'); }
else if(ESSAI){
  for(const a of aPublier){ console.log('--- ESSAI À BLANC (rien n\'est publié) ---\nImage : ' + imageAbsolue(a.image) + '\n' + texteFacebook(a)); }
}else if(!process.env.FB_PAGE_ID || !process.env.FB_PAGE_TOKEN){
  console.log('Secrets FB_PAGE_ID / FB_PAGE_TOKEN absents : aucune publication Facebook.');
}else{
  for(const a of aPublier){
    const idPost = await publierSurFacebook(a);
    etat.publies[a.id] = { titre: a.titre, le: new Date().toISOString(), post: idPost };
    await writeFile(ETAT, JSON.stringify(etat, null, 2) + '\n');
    console.log('Publié sur Facebook : ' + a.titre);
  }
}
