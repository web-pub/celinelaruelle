/* ===================================================================
   AVIS DES PARENTS (V36)
   - Côté membre : à la prochaine connexion, une fenêtre propose
     1) de laisser un avis Google (si le lien est renseigné dans Contenu),
     2) d'écrire un témoignage pour le site (avec accord de publication).
     « Plus tard » : redemandé après 30 jours. « Non merci » : plus jamais.
   - Côté Admin / Super Admin : liste des témoignages reçus (onglet Contenu),
     publication sur l'accueil (emplacement 1, 2 ou 3), suppression.
   RGPD : prénom seulement, pas de nom d'enfant ni d'information de santé,
   accord explicite, retrait possible à tout moment.
   =================================================================== */

const AVIS_DELAI_RAPPEL_JOURS = 30;

function lienAvisGoogleValide(lien){
  return typeof lien === 'string' && /^https:\/\/(g\.page|maps\.app\.goo\.gl|search\.google\.com|www\.google\.[a-z.]+|goo\.gl|g\.co)\//.test(lien.trim());
}

async function demanderAvisSiBesoin(user, data){
  if(data.role !== 'membre' || data.username === IDENTIFIANT_DEMO) return;
  if(document.getElementById('modalSecurite') || document.getElementById('overlayConvention')) return; // une seule fenêtre à la fois
  const a = data.avisDemande || {};
  if(a.statut === 'repondu' || a.statut === 'refuse') return;
  if(a.statut === 'plus_tard'){
    if(!a.date) return;
    const d = typeof a.date.toDate === 'function' ? a.date.toDate() : new Date(a.date);
    if(isNaN(d) || (Date.now() - d.getTime()) < AVIS_DELAI_RAPPEL_JOURS * 86400000) return;
  }
  let lienGoogle = '';
  try{
    const snap = await db.collection('site_content').doc('global').get();
    const l = snap.exists ? (snap.data().lien_avis_google || '') : '';
    if(lienAvisGoogleValide(l)) lienGoogle = l.trim();
  }catch(e){ /* pas bloquant */ }
  ouvrirDemandeAvis(user.uid, lienGoogle);
}

const ICONE_ETOILE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3z"/></svg>';
const ICONE_PLUME = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>';

function ouvrirDemandeAvis(uid, lienGoogle){
  fenetreSecurite(`
    <h2>Votre avis compte pour Céline</h2>
    <p>Vous avez été accompagné(e) par Céline ? Quelques mots de votre part aident d'autres familles à franchir le pas. Cela prend deux minutes.</p>
    <div class="avis-choix">
      ${lienGoogle ? `<a class="btn btn-accent" href="${esc(lienGoogle)}" target="_blank" rel="noopener" onclick="noterAvisGoogle(${jsArg(uid)})">${ICONE_ETOILE} Laisser un avis Google</a>` : ''}
      <button class="btn ${lienGoogle ? 'btn-outline' : 'btn-accent'}" onclick="afficherFormTemoignage()">${ICONE_PLUME} Écrire un témoignage pour le site</button>
    </div>
    <div id="formTemoignage" class="hidden mt-24">
      <div id="alerteAvis" class="alert alert-error hidden"></div>
      <label for="avisTexte">Votre témoignage</label>
      <textarea id="avisTexte" rows="5" maxlength="800" placeholder="Ce qui a changé pour votre enfant, pour vous, à la maison..."></textarea>
      <label for="avisSignature">Signature affichée sur le site</label>
      <input id="avisSignature" type="text" maxlength="80" placeholder="Ex. Sophie, maman d'un élève de 2e secondaire">
      <p class="field-hint">Prénom seulement. Merci de ne pas citer le nom de votre enfant ni d'information de santé.</p>
      <label class="case-accord"><input type="checkbox" id="avisAccord"> J'accepte que ce témoignage soit publié sur le site de Céline avec la signature ci-dessus. Je peux demander son retrait à tout moment.</label>
      <div class="text-center mt-24"><button class="btn btn-accent" id="btnEnvoyerAvis" onclick="envoyerTemoignage(${jsArg(uid)})">Envoyer mon témoignage</button></div>
    </div>
    <div class="text-center mt-24 avis-plus-tard">
      <button class="lien-bouton" onclick="reponseAvis(${jsArg(uid)},'plus_tard')">Plus tard</button>
      <button class="lien-bouton" onclick="reponseAvis(${jsArg(uid)},'refuse')">Non merci</button>
    </div>
  `, false);
}

function afficherFormTemoignage(){
  document.getElementById('formTemoignage').classList.remove('hidden');
  document.getElementById('avisTexte').focus();
}

async function enregistrerReponseAvis(uid, statut){
  try{
    await db.collection('users').doc(uid).update({ avisDemande: { statut, date: firebase.firestore.FieldValue.serverTimestamp() } });
  }catch(e){ console.warn('avis', e.code || e); }
}

async function reponseAvis(uid, statut){
  await enregistrerReponseAvis(uid, statut);
  document.getElementById('modalSecurite')?.remove();
}

async function noterAvisGoogle(uid){
  // L'avis Google se dépose sur Google : on note seulement que la demande a reçu une réponse.
  await enregistrerReponseAvis(uid, 'repondu');
}

async function envoyerTemoignage(uid){
  const texte = document.getElementById('avisTexte').value.trim();
  const signature = document.getElementById('avisSignature').value.trim();
  const accord = document.getElementById('avisAccord').checked;
  const alerte = document.getElementById('alerteAvis');
  const erreur = m => { alerte.textContent = m; alerte.classList.remove('hidden'); };
  if(texte.length < 20) return erreur('Quelques mots de plus, s\'il vous plaît (20 caractères minimum).');
  if(!signature) return erreur('Indiquez la signature à afficher (prénom seulement).');
  if(!accord) return erreur('Cochez la case d\'accord pour que Céline puisse publier votre témoignage.');
  const btn = document.getElementById('btnEnvoyerAvis'); btn.disabled = true;
  try{
    await db.collection('temoignages').add({
      uid, texte: texte.slice(0, 800), signature: signature.slice(0, 80), consentement: true,
      statut: 'en_attente', dateCreation: firebase.firestore.FieldValue.serverTimestamp()
    });
    await enregistrerReponseAvis(uid, 'repondu');
    document.querySelector('#modalSecurite .modal').innerHTML = `<h2>Merci !</h2><p>Votre témoignage est bien envoyé. Céline le relira avant de le publier.</p>
      <div class="text-center mt-24"><button class="btn" onclick="document.getElementById('modalSecurite').remove()">Fermer</button></div>`;
  }catch(e){
    btn.disabled = false;
    erreur('L\'envoi a échoué. Réessayez dans un instant.');
  }
}

/* ---------------------- Admin / Super Admin ---------------------- */
async function chargerTemoignagesRecus(){
  const zone = document.getElementById('listeTemoignages');
  if(!zone) return;
  zone.innerHTML = '<p class="small-muted">Chargement...</p>';
  try{
    const snap = await db.collection('temoignages').orderBy('dateCreation', 'desc').get();
    if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucun témoignage reçu pour l\'instant. Les familles sont invitées à en laisser un à leur prochaine connexion.</p>'; return; }
    zone.innerHTML = snap.docs.map(doc => {
      const t = doc.data();
      const date = t.dateCreation && t.dateCreation.toDate ? t.dateCreation.toDate().toLocaleDateString('fr-BE') : '';
      const pill = t.statut === 'publie' ? `<span class="pill pill-valide">Sur l'accueil (${esc(t.emplacement || '')})</span>` : '<span class="pill pill-attente">À relire</span>';
      return `<div class="card temoignage-recu">
        <div class="toolbar" style="margin-bottom:8px;"><strong>${esc(t.signature)}</strong> ${pill} <span class="small-muted">${esc(date)}</span></div>
        <p style="white-space:pre-line;">${esc(t.texte)}</p>
        <div class="cta-group">
          <select id="empl_${esc(doc.id)}" aria-label="Emplacement sur l'accueil"><option value="1">Emplacement 1</option><option value="2">Emplacement 2</option><option value="3">Emplacement 3</option></select>
          <button class="btn btn-sm" onclick="publierTemoignage(${jsArg(doc.id)})">Afficher sur l'accueil</button>
          <button class="btn btn-sm btn-outline" onclick="supprimerTemoignage(${jsArg(doc.id)})">Supprimer</button>
        </div>
      </div>`;
    }).join('');
  }catch(e){
    zone.innerHTML = '<p class="small-muted">Impossible de charger les témoignages.</p>';
  }
}

async function publierTemoignage(id){
  const n = document.getElementById('empl_' + id).value;
  if(!['1','2','3'].includes(n)) return;
  const snap = await db.collection('temoignages').doc(id).get();
  if(!snap.exists) return;
  const t = snap.data();
  if(!confirm(`Afficher ce témoignage sur l'accueil, à l'emplacement ${n} ? Il remplace celui qui s'y trouve.`)) return;
  await db.collection('site_content').doc('global').set({ [`temoignage${n}_texte`]: t.texte, [`temoignage${n}_auteur`]: t.signature }, { merge: true });
  // Un seul témoignage par emplacement
  const autres = await db.collection('temoignages').where('emplacement', '==', n).get();
  for(const d of autres.docs){ if(d.id !== id) await d.ref.update({ statut: 'en_attente', emplacement: firebase.firestore.FieldValue.delete() }); }
  await db.collection('temoignages').doc(id).update({ statut: 'publie', emplacement: n });
  chargerTemoignagesRecus();
}

async function supprimerTemoignage(id){
  if(!confirm('Supprimer définitivement ce témoignage ? S\'il est affiché sur l\'accueil, il en sera retiré.')) return;
  const snap = await db.collection('temoignages').doc(id).get();
  const t = snap.exists ? snap.data() : null;
  if(t && t.statut === 'publie' && t.emplacement){
    const n = t.emplacement;
    await db.collection('site_content').doc('global').set({
      [`temoignage${n}_texte`]: firebase.firestore.FieldValue.delete(),
      [`temoignage${n}_auteur`]: firebase.firestore.FieldValue.delete()
    }, { merge: true });
  }
  await db.collection('temoignages').doc(id).delete();
  chargerTemoignagesRecus();
}
