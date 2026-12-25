/* ===================================================================
   SÉCURITÉ ET DONNÉES (V34-V35) — commun aux espaces Admin, Super Admin, Membre
   - Changement de mot de passe obligatoire chaque trimestre
     (1er janvier, 1er avril, 1er juillet, 1er octobre), comme aux Cabots.
   - Compte de démonstration « Hexelya » (Super Admin).
   - Sauvegarde complète, export Excel, purge RGPD.
   Tout texte affiché passe par esc() (anti-XSS).
   =================================================================== */

const IDENTIFIANT_DEMO = 'Hexelya';

/* ---------- Mot de passe trimestriel ---------- */
function dateLimiteMdpActuelle(){
  const maintenant = new Date();
  const annee = maintenant.getFullYear();
  const bornes = [new Date(annee, 0, 1), new Date(annee, 3, 1), new Date(annee, 6, 1), new Date(annee, 9, 1)];
  let derniere = new Date(annee - 1, 9, 1);
  for(const b of bornes){ if(b <= maintenant) derniere = b; }
  return derniere;
}
function prochaineDateLimiteMdp(){
  const maintenant = new Date();
  const annee = maintenant.getFullYear();
  const bornes = [new Date(annee, 3, 1), new Date(annee, 6, 1), new Date(annee, 9, 1), new Date(annee + 1, 0, 1)];
  return bornes.find(b => b > maintenant);
}

function fenetreSecurite(html, bloquante){
  document.getElementById('modalSecurite')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modalSecurite';
  overlay.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
  if(!bloquante) overlay.addEventListener('click', e => { if(e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  return overlay;
}

function ouvrirChangementMotDePasse(oblige, premiereConnexion){
  const champ = (id, label, auto) => `<label for="${id}">${label}</label>
    <div class="password-wrap"><input id="${id}" type="password" autocomplete="${auto}">
    <button type="button" class="toggle-eye" onclick="togglePw('${id}', this)" aria-label="Afficher le mot de passe">${ICONE_OEIL}</button></div>`;
  fenetreSecurite(`
    <h2>${premiereConnexion ? 'Bienvenue ! Choisissez votre mot de passe' : (oblige ? 'Changement de mot de passe requis' : 'Changer mon mot de passe')}</h2>
    ${premiereConnexion ? `<p>Le mot de passe reçu à la création du compte est provisoire. Merci d'en choisir un personnel pour continuer.</p>`
      : (oblige ? `<p>Pour la sécurité de tous, le mot de passe se change chaque trimestre (1er janvier, 1er avril, 1er juillet, 1er octobre). Merci d'en choisir un nouveau pour continuer.</p>` : '')}
    <div id="alerteMdp" class="alert alert-error hidden"></div>
    ${champ('mdpActuel', 'Mot de passe actuel', 'current-password')}
    ${champ('mdpNouveau', 'Nouveau mot de passe (10 caractères min., lettres et chiffres)', 'new-password')}
    ${champ('mdpConfirmer', 'Confirmer le nouveau mot de passe', 'new-password')}
    <div class="text-center mt-24">
      <button class="btn" id="btnMdpValider">Changer mon mot de passe</button>
      ${oblige ? '<button class="btn btn-outline" onclick="deconnecter()">Me déconnecter</button>'
               : '<button class="btn btn-outline" onclick="document.getElementById(\'modalSecurite\').remove()">Annuler</button>'}
    </div>
    <p class="small-muted mt-24">Mot de passe actuel oublié ? Contactez Céline par la page Contact : elle pourra vous en attribuer un nouveau.</p>
  `, oblige);
  document.getElementById('btnMdpValider').addEventListener('click', () => executerChangementMotDePasse(oblige));
}

async function executerChangementMotDePasse(oblige){
  const actuel = document.getElementById('mdpActuel').value;
  const nouveau = document.getElementById('mdpNouveau').value;
  const confirmer = document.getElementById('mdpConfirmer').value;
  if(!actuel || !nouveau){ afficherAlerte('alerteMdp', "Merci de remplir tous les champs."); return; }
  if(nouveau.length < 10 || /[^a-zA-Z0-9]/.test(nouveau)){ afficherAlerte('alerteMdp', "Le nouveau mot de passe doit contenir au moins 10 caractères, uniquement des lettres et des chiffres."); return; }
  if(nouveau !== confirmer){ afficherAlerte('alerteMdp', "Les deux nouveaux mots de passe ne sont pas identiques."); return; }
  if(nouveau === actuel){ afficherAlerte('alerteMdp', "Le nouveau mot de passe doit être différent de l'actuel."); return; }
  const btn = document.getElementById('btnMdpValider'); btn.disabled = true;
  try{
    const user = auth.currentUser;
    const cred = firebase.auth.EmailAuthProvider.credential(user.email, actuel);
    await user.reauthenticateWithCredential(cred);
    await user.updatePassword(nouveau);
    const maintenant = new Date().toISOString();
    await db.collection('users').doc(user.uid).update({ dateDernierChangementMdp: maintenant, mdpParDefaut: false });
    // Coffre des mots de passe : lisible par le Super Admin seul (choix d'Hélène)
    await db.collection('passwords_vault').doc(user.uid).set({ motdepasse: nouveau, dateDernierChangementMdp: maintenant }, { merge: true });
    afficherAlerte('alerteMdp', "Mot de passe changé. Utilisez-le à votre prochaine connexion.", 'ok');
    document.getElementById('bandeauMdp')?.remove();
    setTimeout(() => document.getElementById('modalSecurite')?.remove(), 1500);
  }catch(err){
    btn.disabled = false;
    afficherAlerte('alerteMdp', (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential' || err.code === 'auth/invalid-login-credentials')
      ? "Le mot de passe actuel est incorrect." : traduireErreur(err));
  }
}

async function verifierMotDePasseTrimestriel(user, data){
  if(data.username === IDENTIFIANT_DEMO) return;           // compte démo : mot de passe fixe
  // V78 : connexion Google (Hélène) : pas de mot de passe sur le site, la sécurité est celle du compte Google.
  if(data.connexionGoogle === true || (user.providerData || []).some(p => p.providerId === 'google.com')) return;
  const ref = db.collection('users').doc(user.uid);
  // V35 : mot de passe de départ (par défaut) à changer obligatoirement à la première connexion
  if(data.mdpParDefaut === true){ ouvrirChangementMotDePasse(true, true); return; }
  if(!data.dateDernierChangementMdp){
    // Premier passage depuis la V34 : on note la date, l'obligation démarre au prochain trimestre.
    await ref.update({ dateDernierChangementMdp: new Date().toISOString() }).catch(() => {});
    return;
  }
  if(new Date(data.dateDernierChangementMdp) < dateLimiteMdpActuelle()){
    ouvrirChangementMotDePasse(true);
    return;
  }
  const prochaine = prochaineDateLimiteMdp();
  const jours = Math.ceil((prochaine - new Date()) / 86400000);
  if(jours <= 7){
    const main = document.querySelector('main');
    if(main && !document.getElementById('bandeauMdp')){
      main.insertAdjacentHTML('afterbegin', `<div class="alert alert-error" id="bandeauMdp">Le ${esc(prochaine.toLocaleDateString('fr-BE', { day:'numeric', month:'long' }))}, un changement de mot de passe vous sera demandé (sécurité, chaque trimestre). Gardez bien votre mot de passe actuel en tête, ou <button class="lien-bouton" onclick="ouvrirChangementMotDePasse(false)">changez-le dès maintenant</button>.</div>`);
    }
  }
}

/* Bouton « Mot de passe » dans l'en-tête des espaces privés */
function ajouterBoutonMotDePasse(){
  const zone = document.querySelector('.app-header-right');
  if(!zone || document.getElementById('btnMonMdp')) return;
  zone.insertAdjacentHTML('afterbegin', `<button class="icon-btn" id="btnMonMdp" aria-label="Changer mon mot de passe" title="Changer mon mot de passe" onclick="ouvrirChangementMotDePasse(false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></button>`);
}

/* ---------- Onglet « Données » (Admin et Super Admin) ---------- */
let roleConnecte = null;

async function chargerDonnees(){
  if(roleConnecte === 'superadmin') afficherEtatDemo();
  try{
    const d = (await db.collection('config').doc('derniere_sauvegarde').get()).data();
    const z = document.getElementById('derniereSauvegarde');
    if(z) z.textContent = d ? ('Dernière sauvegarde : ' + new Date(d.date).toLocaleString('fr-BE') + ' (' + d.enregistrements + ' enregistrements).') : 'Aucune sauvegarde enregistrée pour le moment.';
  }catch(e){}
}

/* ---------- Compte de démonstration « Hexelya » (Super Admin) ----------
   Visible par l'Admin, jamais modifiable ni supprimable par elle (règles Firestore). */
async function afficherEtatDemo(){
  const z = document.getElementById('etatDemo'); if(!z) return;
  const snap = await db.collection('users').where('username', '==', IDENTIFIANT_DEMO).get();
  z.innerHTML = snap.empty
    ? `<button class="btn" onclick="creerCompteDemo()">Créer le compte démo « Hexelya »</button>`
    : `<span class="pill pill-valide">Le compte démo « Hexelya » existe</span>`;
}
async function creerCompteDemo(){
  if(!confirm("Créer le compte de démonstration « Hexelya » (identifiant Hexelya, mot de passe hexelya) ? Il ne contient que des données fictives.")) return;
  try{
    const uid = await creerCompteMembre(IDENTIFIANT_DEMO, 'hexelya', 'membre');
    await db.collection('users').doc(uid).set({ username: IDENTIFIANT_DEMO, role: 'membre', email: '', demo: true, derniereConnexion: null, dateCreation: firebase.firestore.FieldValue.serverTimestamp() });
    await db.collection('passwords_vault').doc(uid).set({ nom: 'Démo', prenom: 'Hexelya', username: IDENTIFIANT_DEMO, motdepasse: 'hexelya', role: 'membre', derniereConnexion: null });
    await db.collection('membres').doc(uid).set({ nom: 'Hexelya', prenom: 'Compte démo', email: '', telephone: '', username: IDENTIFIANT_DEMO, demo: true, enfants: [], derniereConnexion: null, dateCreation: firebase.firestore.FieldValue.serverTimestamp() });
    afficherEtatDemo();
    if(typeof chargerMembres === 'function') chargerMembres();
  }catch(err){ alert(err.code === 'auth/email-already-in-use' ? "Le compte Hexelya existe déjà dans Firebase Authentication." : traduireErreur(err)); }
}

/* ---------- Sauvegarde et export ---------- */
const COLLECTIONS_EXPORT = ['membres','enfants','journal_entries','planning_disponibilites','reservations',
  'compta_achats','compta_ventes','compta_recettes','compta_categories','boutique_produits','commandes',
  'blog_articles','livres','site_content','demandes_inscription','config','contrat_versions','contrat_acceptations','temoignages'];
function valeurExport(v){
  if(v && typeof v.toDate === 'function') return v.toDate().toISOString();
  if(Array.isArray(v) || (v && typeof v === 'object')) return JSON.stringify(v, (k, x) => (x && typeof x.toDate === 'function') ? x.toDate().toISOString() : x);
  return v ?? '';
}
async function lireToutesLesDonnees(collections){
  const res = {};
  for(const c of collections){
    /* V78 : jamais de mot de passe dans une sauvegarde ou un export. */
    try{ const s = await db.collection(c).get(); res[c] = s.docs.map(d => { const o = { _id: d.id, ...d.data() }; delete o.motdepasse; return o; }); }
    catch(e){ res[c] = { erreur: e.code || e.message }; }
  }
  return res;
}
function telecharger(nom, contenu, type){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenu], { type }));
  a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function horodatage(){ const d = new Date(), p = n => String(n).padStart(2,'0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}h${p(d.getMinutes())}`; }

/* Sauvegarde complète en JSON (Super Admin) : toutes les collections, y compris les fiches
   techniques des comptes et l'historique des connexions. Les mots de passe ne sont JAMAIS
   inclus : un fichier qui circule ne doit pas contenir le coffre. */
async function sauvegardeComplete(){
  const st = document.getElementById('statutSauvegarde'); st.textContent = 'Sauvegarde en cours...';
  const donnees = await lireToutesLesDonnees([...COLLECTIONS_EXPORT, 'users', 'connexions_log']);
  const json = JSON.stringify({ site: 'celinelaruelle', version: typeof SITE_VERSION !== 'undefined' ? SITE_VERSION : '', date: new Date().toISOString(), donnees },
    (k, x) => (x && typeof x.toDate === 'function') ? { __date: x.toDate().toISOString() } : x, 2);
  telecharger(`sauvegarde-celinelaruelle_${horodatage()}.json`, json, 'application/json');
  const nb = Object.values(donnees).reduce((t, l) => t + (Array.isArray(l) ? l.length : 0), 0);
  st.textContent = `Sauvegarde téléchargée : ${nb} enregistrements. Contient des données personnelles : à garder en lieu sûr (pas sur un ordinateur partagé).`;
  try{ await db.collection('config').doc('derniere_sauvegarde').set({ date: new Date().toISOString(), enregistrements: nb }); }catch(e){}
}

/* Export Excel (Admin et Super Admin) : un onglet par type de données. Sans mots de passe. */
function chargerXlsx(){
  return new Promise((ok, ko) => {
    if(window.XLSX) return ok();
    const s = document.createElement('script'); s.src = 'assets/xlsx-0.18.5.full.min.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s);
  });
}
async function exporterExcel(){
  const st = document.getElementById('statutExport'); st.textContent = 'Préparation du fichier Excel...';
  try{
    await chargerXlsx();
    const donnees = await lireToutesLesDonnees(COLLECTIONS_EXPORT);
    const classeur = XLSX.utils.book_new();
    const sommaire = [];
    for(const [c, lignes] of Object.entries(donnees)){
      if(!Array.isArray(lignes)){ sommaire.push({ Donnees: c, Lignes: 'illisible : ' + lignes.erreur }); continue; }
      sommaire.push({ Donnees: c, Lignes: lignes.length });
      const plat = lignes.map(l => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, valeurExport(v)])));
      XLSX.utils.book_append_sheet(classeur, XLSX.utils.json_to_sheet(plat.length ? plat : [{ info: 'aucune donnée' }]), c.slice(0, 31));
    }
    const feuilleSommaire = XLSX.utils.json_to_sheet(sommaire);
    XLSX.utils.book_append_sheet(classeur, feuilleSommaire, 'Sommaire');
    classeur.SheetNames.unshift(classeur.SheetNames.pop());
    XLSX.writeFile(classeur, `donnees-celinelaruelle_${horodatage()}.xlsx`);
    st.textContent = "Fichier Excel téléchargé. Il contient des données personnelles : à garder en lieu sûr.";
  }catch(err){ st.textContent = 'Export impossible : ' + (err.code ? traduireErreur(err) : (err.message || err)); }
}

/* ---------- Purge RGPD (Super Admin) ----------
   Durées : demandes refusées 3 mois, historique des connexions 1 an,
   familles sans connexion depuis 1 an (fiche, enfants, journal) : proposées, jamais supprimées sans confirmation.
   La compta (7 ans) n'est jamais concernée. */
async function analyserPurge(){
  const z = document.getElementById('resultatPurge'); z.innerHTML = '<p class="small-muted">Analyse en cours...</p>';
  const ilYa = mois => { const d = new Date(); d.setMonth(d.getMonth() - mois); return d; };
  const versDate = v => !v ? null : (v.toDate ? v.toDate() : new Date(v));
  const demandes = (await db.collection('demandes_inscription').get()).docs.filter(d => d.data().statut === 'refuse' && (versDate(d.data().dateCreation) || new Date(0)) < ilYa(3));
  const logs = (await db.collection('connexions_log').get()).docs.filter(d => (versDate(d.data().date) || new Date()) < ilYa(12));
  const membres = (await db.collection('membres').get()).docs.filter(d => d.data().username !== IDENTIFIANT_DEMO
    && (versDate(d.data().derniereConnexion) || versDate(d.data().dateCreation) || new Date()) < ilYa(12));
  window.__purge = { demandes, logs, membres };
  z.innerHTML = `
    <div class="table-wrap"><table><thead><tr><th>Données</th><th>Règle</th><th>À supprimer</th><th></th></tr></thead><tbody>
      <tr><td>Demandes d'inscription refusées</td><td>Plus de 3 mois</td><td>${demandes.length}</td><td class="actions-cell">${demandes.length ? '<button class="btn btn-sm btn-danger" onclick="purger(\'demandes\')">Supprimer</button>' : ''}</td></tr>
      <tr><td>Historique des connexions</td><td>Plus d'1 an</td><td>${logs.length}</td><td class="actions-cell">${logs.length ? '<button class="btn btn-sm btn-danger" onclick="purger(\'logs\')">Supprimer</button>' : ''}</td></tr>
      <tr><td>Familles sans connexion</td><td>Plus d'1 an (fiche, enfants, journal)</td><td>${membres.length}</td><td class="actions-cell">${membres.length ? membres.map(m => `<span class="small-muted">${esc((m.data().prenom || '') + ' ' + (m.data().nom || ''))}</span>`).join('<br>') : ''}</td></tr>
    </tbody></table></div>
    <p class="small-muted">Les familles ne sont jamais supprimées automatiquement. Vérifiez avec Céline que le suivi est bien terminé : la suppression complète d'un compte (fiche, enfants, journal, accès) se fait ensuite avec Hélène. La compta (7 ans) n'est jamais concernée.</p>`;
}
async function purger(type){
  const liste = (window.__purge || {})[type] || [];
  if(!liste.length) return;
  if(!confirm(`Supprimer définitivement ${liste.length} élément(s) ? Faites d'abord une sauvegarde si besoin.`)) return;
  for(const d of liste){ await d.ref.delete(); }
  analyserPurge();
}

/* ---------- Lancement après connexion (appelé par protegerPage) ---------- */
async function apresConnexionSecurite(user, data){
  roleConnecte = data.role;
  ajouterBoutonMotDePasse();
  // V84 : trace publique (date seule) pour la veille GitHub des 6 mois sans connexion admin.
  if(data.role === 'admin' || data.role === 'superadmin') db.collection('public').doc('activite_admin').set({ derniere: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});
  await verifierMotDePasseTrimestriel(user, data);
  // V36 : demande d'avis aux parents (Google + témoignage), si aucune autre fenêtre n'est ouverte
  if(typeof demanderAvisSiBesoin === 'function') await demanderAvisSiBesoin(user, data);
  // La convention (signature bloquante de l'Admin) est gérée par assets/convention.js (V33).
}
