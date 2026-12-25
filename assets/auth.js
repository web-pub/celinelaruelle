/* ===================================================================
   AUTHENTIFICATION — commun à toutes les pages
   =================================================================== */

/* Traduction des erreurs Firebase en messages clairs (FR) */
function traduireErreur(err){
  const code = err && err.code ? err.code : '';
  const map = {
    'auth/invalid-email': "Identifiant invalide.",
    'auth/user-not-found': "Ce compte n'existe pas. Vérifiez votre identifiant.",
    'auth/wrong-password': "Mot de passe incorrect.",
    'auth/invalid-credential': "Identifiant ou mot de passe incorrect.",
    'auth/invalid-login-credentials': "Identifiant ou mot de passe incorrect.",
    'auth/too-many-requests': "Trop de tentatives. Réessayez dans quelques minutes.",
    'auth/network-request-failed': "Problème de connexion internet. Réessaie.",
    'auth/email-already-in-use': "Cet identifiant est déjà utilisé.",
    'auth/weak-password': "Le mot de passe doit contenir au moins 10 caractères.",
    'permission-denied': "Accès refusé : vous n'avez pas les droits pour cette action."
  };
  return map[code] || ("Une erreur est survenue (" + (code || err.message || 'inconnue') + "). Réessayez ou contactez Hélène.");
}

function afficherAlerte(elementId, message, type){
  const el = document.getElementById(elementId);
  if(!el) return;
  el.textContent = message;
  el.className = 'alert ' + (type === 'ok' ? 'alert-ok' : 'alert-error');
  el.classList.remove('hidden');
}

function masquerAlerte(elementId){
  const el = document.getElementById(elementId);
  if(el) el.classList.add('hidden');
}

/* Bascule affichage/masquage d'un mot de passe via l'icône œil */
const ICONE_OEIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICONE_OEIL_BARRE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3l18 18"/><path d="M10.6 5.2A11 11 0 0 1 12 5c7 0 11 7 11 7a13.3 13.3 0 0 1-3.4 4M6.6 6.6C3.8 8.3 1 12 1 12s4 7 11 7a10.6 10.6 0 0 0 5-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

function togglePw(id, btn){
  const el = document.getElementById(id);
  if(!el) return;
  if(el.type === 'password'){ el.type = 'text'; btn.innerHTML = ICONE_OEIL_BARRE; }
  else { el.type = 'password'; btn.innerHTML = ICONE_OEIL; }
}

/* Connexion par identifiant + mot de passe */
function connecter(identifiant, motDePasse, alerteId, onSuccess){
  masquerAlerte(alerteId);
  if(!identifiant || !motDePasse){
    afficherAlerte(alerteId, "Merci de remplir l'identifiant et le mot de passe.");
    return;
  }
  const email = usernameToEmail(identifiant);
  auth.signInWithEmailAndPassword(email, motDePasse)
    .then(async (cred) => {
      const uid = cred.user.uid;
      const userRef = db.collection('users').doc(uid);
      const snap = await userRef.get();
      if(!snap.exists){
        afficherAlerte(alerteId, "Votre compte existe mais votre fiche est introuvable. Contactez Hélène.");
        auth.signOut();
        return;
      }
      const data = snap.data();
      // V83 : compte archivé (aucune connexion depuis 3 mois) : pas d'accès, données gardées.
      if(data.archive === true && data.role === 'membre'){
        afficherAlerte(alerteId, "Votre compte a été archivé car il n'a pas été utilisé depuis 3 mois. Vos données sont conservées : contactez Céline pour le réactiver.");
        auth.signOut();
        return;
      }
      const now = firebase.firestore.FieldValue.serverTimestamp();
      await userRef.update({ derniereConnexion: now });
      // V83 : la fiche membre garde aussi la date de dernière connexion (liste de l'admin, purge RGPD).
      if(data.role === 'membre') db.collection('membres').doc(uid).update({ derniereConnexion: now }).catch(() => {});
      // Historique visible dans l'onglet "mots de passe" (super admin) et fiche membre
      await db.collection('passwords_vault').doc(uid).set({ derniereConnexion: now }, { merge:true });
      await db.collection('connexions_log').add({
        uid, username: data.username, role: data.role, date: now
      });
      if(typeof onSuccess === 'function') onSuccess(data);
    })
    .catch(err => afficherAlerte(alerteId, traduireErreur(err)));
}

/* V78 : connexion Google réservée au Super Admin (adresse autorisée dans acces_google, côté Firestore).
   À la première connexion, la fiche Super Admin de ce compte Google est créée ; les règles refusent tout autre compte. */
function connecterGoogle(alerteId, onSuccess){
  masquerAlerte(alerteId);
  const fournisseur = new firebase.auth.GoogleAuthProvider();
  fournisseur.setCustomParameters({ prompt: 'select_account' });
  auth.signInWithPopup(fournisseur)
    .then(async (cred) => {
      const u = cred.user, ref = db.collection('users').doc(u.uid);
      const now = firebase.firestore.FieldValue.serverTimestamp();
      let snap = await ref.get().catch(() => null);
      try{
        if(!snap || !snap.exists){
          await ref.set({ username: 'Hélène (Google)', role: 'superadmin', email: u.email, connexionGoogle: true, derniereConnexion: null, dateCreation: now });
          snap = await ref.get();
        }
        const data = snap.data();
        if(data.role !== 'superadmin') throw new Error('refus');
        await db.collection('acces_google').doc(u.email).get();   // contrôle : lisible seulement si l'accès est valide
        await ref.update({ derniereConnexion: now });
        await db.collection('connexions_log').add({ uid: u.uid, username: data.username, role: data.role, date: now, mode: 'google' });
        if(typeof onSuccess === 'function') onSuccess(data);
      }catch(e){
        await auth.signOut();
        afficherAlerte(alerteId, "Ce compte Google n'a pas accès à cet espace.");
      }
    })
    .catch(err => {
      if(err && (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request')) return;
      afficherAlerte(alerteId, traduireErreur(err));
    });
}

function deconnecter(){
  auth.signOut().then(() => { window.location.href = 'login.html'; });
}

/* Garde de page : vérifie le rôle requis, redirige sinon.
   rolesAutorises: tableau, ex. ['admin','superadmin'] */
function protegerPage(rolesAutorises, callback){
  auth.onAuthStateChanged(async (user) => {
    if(!user){
      window.location.href = 'login.html';
      return;
    }
    try{
      const snap = await db.collection('users').doc(user.uid).get();
      if(!snap.exists){
        alert("Fiche utilisateur introuvable. Déconnexion.");
        auth.signOut().then(()=> window.location.href = 'login.html');
        return;
      }
      const data = snap.data();
      if(!rolesAutorises.includes(data.role)){
        alert("Accès refusé : cette page ne correspond pas à votre rôle.");
        window.location.href = 'login.html';
        return;
      }
      callback(user, data);
      // V34 : mot de passe trimestriel (assets/securite.js)
      if(typeof apresConnexionSecurite === 'function') apresConnexionSecurite(user, data);
    }catch(err){
      alert(traduireErreur(err));
    }
  });
}
