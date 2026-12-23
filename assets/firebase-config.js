/* ===================================================================
   CONFIGURATION FIREBASE — projet "celinelaruelle"
   -------------------------------------------------------------------
   1) Va sur https://console.firebase.google.com
   2) Crée un projet nommé par exemple "celinelaruelle"
   3) Active Authentication > Sign-in method > Email/Password
   4) Active Firestore Database (mode production)
   5) Dans "Paramètres du projet > Général > Vos applications",
      crée une application Web et colle ici les valeurs affichées.
   =================================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyBlQocbjltMD6x-JZsRVQoEuYIfqOJmbPU",
  authDomain: "celinelaruellecoach.firebaseapp.com",
  projectId: "celinelaruellecoach",
  storageBucket: "celinelaruellecoach.firebasestorage.app",
  messagingSenderId: "203218504810",
  appId: "1:203218504810:web:d6ab9facd9e7464cc88e13"
};

// Référence projet Firebase — reprise dans les règles Firestore (voir firestore.rules)
// Dépôt GitHub (hébergement du site) : celinelaruelle
const PROJECT_REF = "celinelaruellecoach";

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
/* auth n'est initialisé que si le SDK Firebase Auth est chargé sur la page
   (pages publiques comme blog.html/livres.html n'en ont pas besoin). */
const auth = firebase.auth ? firebase.auth() : null;

/* Domaine fictif utilisé pour générer un email technique à partir d'un
   simple identifiant (les membres/admin se connectent en "identifiant + mot
   de passe", pas en email). */
const AUTH_DOMAIN_SUFFIX = "@celinelaruelle.local";

/* Sécurité (anti-XSS) : tout texte venant de Firestore ou d'un formulaire
   passe par esc() avant d'être inséré en HTML, et par jsArg() quand il sert
   d'argument dans un onclick="...". */
function esc(v){
  return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function jsArg(v){
  return esc(JSON.stringify(String(v ?? '')));
}

function usernameToEmail(username){
  return username.trim().toLowerCase().replace(/\s+/g,'') + AUTH_DOMAIN_SUFFIX;
}

/* V39 : texte d'article échappé, avec les liens https rendus cliquables (ouverture dans un nouvel onglet). */
function texteAvecLiens(t){
  /* V57 : [texte](https://adresse) devient un lien avec ce texte ; une adresse seule reste un lien. */
  return esc(t).replace(/\[([^\]<>]{1,150})\]\((https:\/\/[^\s<>"'()]+)\)|https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/g,
    (m, txt, url) => url ? `<a href="${url}" target="_blank" rel="noopener nofollow">${txt}</a>` : `<a href="${m}" target="_blank" rel="noopener nofollow">${m}</a>`);
}
/* V48 : mise en forme du texte d'un article.
   Le texte est écrit en clair dans l'admin (paragraphes séparés par une ligne vide).
   - Une ligne courte, seule ou en tête de paragraphe, sans ponctuation finale
     (. ! ? : ; , …) devient un intertitre (h2).
   - Des lignes qui commencent toutes par « 1. », « 2) »… deviennent une liste numérotée ;
     par « - » ou « • », une liste à puces.
   - Le reste reste en paragraphes. Tout le texte passe par esc() (anti-XSS). */
function estIntertitre(l){
  l = l.trim();
  /* V59 : une formule (« P = 2 × 20 ») n'est jamais un intertitre. */
  if (/[=×÷|]/.test(l)) return false;
  return l.length >= 3 && l.length <= 80 && !/[.!?…:;,»"]$/.test(l) && !/^(\d+[.)]|[-•–])\s/.test(l) && /^[A-ZÀ-ÖØ-Þ«"]/.test(l);
}
function blocEnHtml(lignes){
  if (!lignes.length) return '';
  /* V59 : tableau écrit avec des barres « | Jour | Pommes | » ; la ligne « |---| » sépare l'en-tête. */
  if (lignes.length >= 2 && lignes.every(l => /^\|.*\|$/.test(l))) {
    const cases = l => l.slice(1, -1).split('|').map(c => c.trim());
    const corps = lignes.filter(l => !/^\|[\s:|-]+\|$/.test(l));
    const entete = cases(corps[0]);
    const nb = v => /^[\d\s.,]+(\s?[a-zA-Z°%²³]+)?$/.test(v) ? ' class="nb"' : '';
    return '<div class="article-tableau"><table><thead><tr>' + entete.map(c => '<th>' + texteAvecLiens(c) + '</th>').join('') + '</tr></thead><tbody>' +
      corps.slice(1).map(l => '<tr>' + cases(l).map(c => '<td' + nb(c) + '>' + texteAvecLiens(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }
  if (lignes.every(l => /^\s*\d+[.)]\s+/.test(l))) return '<ol>' + lignes.map(l => '<li>' + texteAvecLiens(l.replace(/^\s*\d+[.)]\s+/, '')) + '</li>').join('') + '</ol>';
  if (lignes.every(l => /^\s*[-•–]\s+/.test(l))) return '<ul>' + lignes.map(l => '<li>' + texteAvecLiens(l.replace(/^\s*[-•–]\s+/, '')) + '</li>').join('') + '</ul>';
  return '<p>' + lignes.map(texteAvecLiens).join('<br>') + '</p>';
}
function articleEnHtml(t){
  return String(t || '').replace(/\r/g, '').split(/\n\s*\n/).map((bloc, i) => {
    const lignes = bloc.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lignes.length) return '';
    /* V53 : « ## Intertitre » (format des articles rédigés hors du site), même s'il finit par « ? ». */
    if (/^#{2,3}\s+\S/.test(lignes[0])) {
      return '<h2 class="article-intertitre">' + texteAvecLiens(lignes[0].replace(/^#{2,3}\s+/, '')) + '</h2>' + blocEnHtml(lignes.slice(1));
    }
    if (i > 0 && estIntertitre(lignes[0]) && !(lignes.length > 1 && /^\s*\d+[.)]\s/.test(lignes[0]))) {
      return '<h2 class="article-intertitre">' + texteAvecLiens(lignes[0]) + '</h2>' + blocEnHtml(lignes.slice(1));
    }
    /* « 1. Revenir au rythme en douceur » suivi d'un paragraphe : intertitre numéroté. */
    if (i > 0 && lignes.length > 1 && /^\d+[.)]\s+/.test(lignes[0]) && estIntertitre(lignes[0].replace(/^\d+[.)]\s+/, '')) && !lignes.every(l => /^\d+[.)]\s+/.test(l))) {
      return '<h2 class="article-intertitre">' + texteAvecLiens(lignes[0]) + '</h2>' + blocEnHtml(lignes.slice(1));
    }
    return blocEnHtml(lignes);
  }).join('');
}
/* V49 : image affichée en WebP. Les images du site (assets/…) existent en WebP ;
   le JPG reste seulement pour le partage sur les réseaux sociaux (og:image).
   Un chemin enregistré en .jpg dans la base est donc affiché en .webp. */
function imageWebp(v){
  if (typeof v !== 'string') return '';
  if (/^assets\/[\w.\-]+\.(jpe?g|png)$/i.test(v)) return v.replace(/\.(jpe?g|png)$/i, '.webp');
  return /^(assets\/[\w.\-]+|https:\/\/\S+)$/.test(v) ? v : '';
}
/* V39 : crédit photo (Unsplash) sous l'image, lien vérifié. */
function creditPhoto(a){
  if(!a || !/^https:\/\/unsplash\.com\/photos\/[\w-]+$/.test(a.creditUrl || '')) return '';
  return `<p class="credit-photo">Photo : <a href="${esc(a.creditUrl)}" target="_blank" rel="noopener nofollow">Unsplash</a></p>`;
}
