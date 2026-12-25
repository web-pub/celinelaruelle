/* ===================================================================
   TABLEAU DE BORD COMMUN — Admin & Super Admin
   Onglets : Membres · Planning · Compta · Boutique
   =================================================================== */

function formatDate(ts){
  if(!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('fr-BE') + ' à ' + d.toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit'});
}

function ouvrirModal(html){
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modalOverlay';
  overlay.innerHTML = '<div class="modal">' + html + '</div>';
  overlay.addEventListener('click', (e) => { if(e.target === overlay) fermerModal(); });
  document.body.appendChild(overlay);
}
function fermerModal(){
  const el = document.getElementById('modalOverlay');
  if(el) el.remove();
}

/* ---------------------- ONGLET MEMBRES ---------------------- */
async function chargerMembres(){
  const zoneDemandes = document.getElementById('listeDemandes');
  const zoneMembres = document.getElementById('listeMembres');
  if(!zoneDemandes || !zoneMembres) return;


  const demandesSnap = await db.collection('demandes_inscription').where('statut','==','en_attente').get();
  if(demandesSnap.empty){
    zoneDemandes.innerHTML = '<p class="small-muted">Aucune demande en attente.</p>';
  }else{
    let rows = '';
    /* V78 : efface le mot de passe des anciennes demandes (avant V78, le formulaire le demandait). */
    demandesSnap.forEach(doc => { if(doc.data().motdepasse !== undefined) doc.ref.update({ motdepasse: firebase.firestore.FieldValue.delete() }).catch(() => {}); });
    demandesSnap.forEach(doc => {
      const d = doc.data();
      rows += `<tr>
        <td>${esc(d.prenom)} ${esc(d.nom)}</td><td>${esc(d.email)}</td><td>${esc(d.telephone)}</td>
        <td style="max-width:220px;">${esc(d.raison || '—')}</td>
        <td>
          <button class="btn btn-sm" onclick="validerDemande(${jsArg(doc.id)})">Valider</button>
          <button class="btn btn-sm btn-danger" onclick="refuserDemande(${jsArg(doc.id)})">Refuser</button>
        </td></tr>`;
    });
    zoneDemandes.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Nom</th><th>Email</th><th>Téléphone</th><th>Motif</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  const [membresSnap, usersSnap] = await Promise.all([
    db.collection('membres').orderBy('dateCreation','desc').get(),
    db.collection('users').get()
  ]);
  const comptes = {};
  usersSnap.forEach(d => { comptes[d.id] = d.data(); });
  // RÈGLE FIXE D'HÉLÈNE (V83) : un membre sans connexion depuis 3 mois est archivé
  // automatiquement (jamais l'admin, le super admin ni le compte démo). Archivage seulement.
  const maintenant = new Date();
  const protege = (m) => m.role !== 'membre' || m.demo === true || m.username === 'Hexelya';
  const actifs = [], archives = [];
  membresSnap.forEach(doc => {
    const c = comptes[doc.id] || {};
    const m = Object.assign({}, doc.data(), {
      id: doc.id, role: c.role || 'membre', demo: doc.data().demo || c.demo,
      archive: doc.data().archive || c.archive,
      derniereConnexion: c.derniereConnexion || doc.data().derniereConnexion,
      dateReactivation: c.dateReactivation || doc.data().dateReactivation
    });
    if(aArchiverPourInactivite(m, protege, maintenant)){
      const champs = { archive: true, archiveAuto: true, dateArchivage: maintenant.toISOString(), motifArchivage: MOTIF_ARCHIVAGE_AUTO };
      Object.assign(m, champs);
      db.collection('users').doc(doc.id).update(champs).catch(err => console.error('Archivage automatique (compte) impossible :', err));
      db.collection('membres').doc(doc.id).update(champs).catch(err => console.error('Archivage automatique (fiche) impossible :', err));
    }
    (m.archive ? archives : actifs).push(m);
  });
  if(!actifs.length){
    zoneMembres.innerHTML = '<p class="small-muted">Aucun membre actif pour le moment.</p>';
  }else{
    const rows = actifs.map(m => `<tr>
        <td>${esc(m.prenom)} ${esc(m.nom)}</td><td>${esc(m.username)}</td><td>${esc(m.email)}</td>
        <td>${formatDate(m.derniereConnexion)}</td>
        <td><button class="btn btn-sm btn-outline" onclick="voirFicheMembre(${jsArg(m.id)})">Voir la fiche</button></td>
      </tr>`).join('');
    zoneMembres.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Parent</th><th>Identifiant</th><th>Email</th><th>Dernière connexion</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  if(archives.length){
    const rowsA = archives.map(m => `<tr>
        <td>${esc(m.prenom)} ${esc(m.nom)}</td><td>${esc(m.username)}</td>
        <td>${m.archiveAuto ? 'Automatique le ' + esc(new Date(m.dateArchivage).toLocaleDateString('fr-BE')) + ' (aucune connexion depuis 3 mois)' : 'Archivé'}</td>
        <td><button class="btn btn-sm btn-outline" onclick="reactiverMembre(${jsArg(m.id)})">Réactiver</button></td>
      </tr>`).join('');
    zoneMembres.innerHTML += `<h3 class="mt-24" style="font-size:1.05rem;">Membres archivés (${archives.length})</h3>
      <p class="small-muted">Un membre archivé ne peut plus se connecter. Ses données sont gardées. Réactivez-le s'il revient.</p>
      <div class="table-wrap"><table><thead><tr><th>Parent</th><th>Identifiant</th><th>Archivage</th><th></th></tr></thead><tbody>${rowsA}</tbody></table></div>`;
  }
}

async function reactiverMembre(id){
  const champs = { archive: false, archiveAuto: false, dateReactivation: new Date().toISOString() };
  try{
    await db.collection('users').doc(id).update(champs);
    await db.collection('membres').doc(id).update(champs);
    chargerMembres();
  }catch(err){ alert('Réactivation impossible : ' + traduireErreur(err)); }
}

/* Crée le compte Firebase Auth SANS déconnecter l'admin en cours,
   via une seconde instance d'application Firebase temporaire. */
async function creerCompteMembre(username, motdepasse, role){
  const secondaryApp = firebase.apps.find(a => a.name === 'secondary') || firebase.initializeApp(firebaseConfig, 'secondary');
  const secondaryAuth = secondaryApp.auth();
  const email = usernameToEmail(username);
  const cred = await secondaryAuth.createUserWithEmailAndPassword(email, motdepasse);
  const uid = cred.user.uid;
  await secondaryAuth.signOut();
  return uid;
}

async function validerDemande(demandeId){
  if(!confirm("Valider cette demande et créer le compte membre ?")) return;
  try{
    const ref = db.collection('demandes_inscription').doc(demandeId);
    const snap = await ref.get();
    const d = snap.data();

    let username = d.username;
    /* V78 : le mot de passe n'est jamais repris de la demande (lisible par l'admin).
       L'admin donne un mot de passe par défaut, à changer à la première connexion. */
    let motdepasse = '';

    if(!username){
      while(true){
        username = prompt("Cette demande vient de la mini fiche \"Devenir membre\" : choisissez un identifiant pour " + d.prenom + " " + d.nom + " (lettres et chiffres uniquement) :");
        if(username === null) return;
        username = username.trim();
        if(username && !/[^a-zA-Z0-9]/.test(username)) break;
        alert("Identifiant invalide : lettres et chiffres uniquement, sans espace.");
      }
    }
    while(true){
      motdepasse = prompt("Mot de passe par défaut pour " + username + " (10 caractères min., lettres et chiffres uniquement). Il devra être changé à la première connexion :");
      if(motdepasse === null) return;
      if(motdepasse.length >= 10 && !/[^a-zA-Z0-9]/.test(motdepasse)) break;
      alert("Mot de passe invalide : 10 caractères minimum, sans caractère spécial.");
    }

    const uid = await creerCompteMembre(username, motdepasse, 'membre');

    await db.collection('users').doc(uid).set({
      username: username, role: 'membre', email: d.email, mdpParDefaut: true,
      derniereConnexion: null, dateCreation: firebase.firestore.FieldValue.serverTimestamp()
    });
    await db.collection('passwords_vault').doc(uid).set({
      nom: d.nom, prenom: d.prenom, username: username, motdepasse: motdepasse,
      role: 'membre', derniereConnexion: null
    });
    await db.collection('membres').doc(uid).set({
      nom: d.nom, prenom: d.prenom, email: d.email, telephone: d.telephone,
      username: username, raisonInitiale: d.raison || '', enfants: [],
      derniereConnexion: null, dateCreation: firebase.firestore.FieldValue.serverTimestamp()
    });
    // Le mot de passe ne reste que dans le coffre (lu par le Super Admin seul)
    await ref.update({ statut: 'valide', motdepasse: firebase.firestore.FieldValue.delete() });
    alert("Compte membre créé. Identifiant : " + username);
    chargerMembres();
  }catch(err){
    alert(traduireErreur(err));
  }
}

async function refuserDemande(demandeId){
  if(!confirm("Refuser cette demande ?")) return;
  await db.collection('demandes_inscription').doc(demandeId).update({ statut: 'refuse', motdepasse: firebase.firestore.FieldValue.delete() });
  chargerMembres();
}

const CATEGORIES_JOURNAL = ['Général','Devoirs','Comportement','Points positifs','À travailler'];

async function voirFicheMembre(membreId){
  const snap = await db.collection('membres').doc(membreId).get();
  const m = snap.data();
  const enfantsSnap = await db.collection('enfants').where('membreId','==',membreId).get();
  let enfantsHtml = '<p class="small-muted">Aucun enfant enregistré.</p>';
  if(!enfantsSnap.empty){
    enfantsHtml = '';
    for(const doc of enfantsSnap.docs){
      const e = doc.data();
      enfantsHtml += `<div class="card mt-24">
        <div class="toolbar" style="margin-bottom:8px;">
          <div><h3 style="margin:0;">${esc(e.prenom)} ${esc(e.nom)}</h3>
          <p class="small-muted" style="margin:2px 0 0;">Né(e) le ${esc(e.dateNaissance || '—')} · ${esc(e.ecole || '—')} · ${esc(e.classe || '—')}</p></div>
          <button class="btn btn-sm" onclick="ouvrirModalEntreeJournal(${jsArg(doc.id)},${jsArg(membreId)})"><svg class="ico-btn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Ajouter au journal</button>
        </div>
        <strong>Journal de classe</strong>
        <div id="journal_${esc(doc.id)}" class="mt-24"><p class="small-muted">Chargement...</p></div>
      </div>`;
    }
  }
  ouvrirModal(`
    <h2>Fiche membre</h2>
    <div id="alerteFicheAdmin" class="alert alert-error hidden"></div>
    <label>Nom <span class="req">*</span></label><input id="fa_nom" value="${esc(m.nom)}">
    <label>Prénom <span class="req">*</span></label><input id="fa_prenom" value="${esc(m.prenom)}">
    <label>Email <span class="req">*</span></label><input id="fa_email" type="email" value="${esc(m.email)}">
    <label>Téléphone</label><input id="fa_telephone" value="${esc(m.telephone)}">
    <p class="note-obligatoire"><span class="req">*</span> Champs obligatoires</p>
    ${(m.username === 'Hexelya' && typeof roleConnecte !== 'undefined' && roleConnecte !== 'superadmin')
      ? '<p class="small-muted mt-24">Compte de démonstration : modifiable par le Super Admin seulement.</p>'
      : `<button class="btn btn-sm mt-24" onclick="enregistrerFicheAdmin(${jsArg(membreId)})">Enregistrer la fiche</button>`}
    <p class="small-muted mt-24">Identifiant : ${esc(m.username)} · Dernière connexion : ${formatDate(m.derniereConnexion)}</p>
    <div class="divider"></div>
    <div class="toolbar">
      <h3 style="margin:0;">Enfants</h3>
      <button class="btn btn-sm" onclick="ouvrirModalAjoutEnfantAdmin(${jsArg(membreId)})"><svg class="ico-btn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Ajouter un enfant</button>
    </div>
    ${enfantsHtml}
    <div class="text-center mt-24"><button class="btn btn-outline" onclick="fermerModal()">Fermer</button></div>
  `);
  enfantsSnap.forEach(doc => chargerJournalEnfant(doc.id, 'journal_' + doc.id));
}

async function enregistrerFicheAdmin(membreId){
  const nom = document.getElementById('fa_nom').value.trim();
  const prenom = document.getElementById('fa_prenom').value.trim();
  const email = document.getElementById('fa_email').value.trim();
  const telephone = document.getElementById('fa_telephone').value.trim();
  if(!nom || !prenom || !email){ afficherAlerte('alerteFicheAdmin', "Nom, prénom et email sont obligatoires."); return; }
  await db.collection('membres').doc(membreId).update({ nom, prenom, email, telephone });
  fermerModal();
  voirFicheMembre(membreId);
  chargerMembres();
}

function ouvrirModalAjoutEnfantAdmin(membreId){
  ouvrirModal(`
    <h2>Ajouter un enfant</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Nom <span class="req">*</span></label><input id="ea_nom">
    <label>Prénom <span class="req">*</span></label><input id="ea_prenom">
    <label>Date de naissance</label><input id="ea_naissance" type="date">
    <label>École</label><input id="ea_ecole">
    <label>Classe</label><input id="ea_classe">
    <p class="note-obligatoire"><span class="req">*</span> Champs obligatoires</p>
    <div class="text-center mt-24">
      <button class="btn" onclick="creerEnfantAdmin(${jsArg(membreId)})">Ajouter</button>
      <button class="btn btn-outline" onclick="fermerModal(); voirFicheMembre(${jsArg(membreId)});">Annuler</button>
    </div>
  `);
}

async function creerEnfantAdmin(membreId){
  const nom = document.getElementById('ea_nom').value.trim();
  const prenom = document.getElementById('ea_prenom').value.trim();
  const dateNaissance = document.getElementById('ea_naissance').value;
  const ecole = document.getElementById('ea_ecole').value.trim();
  const classe = document.getElementById('ea_classe').value.trim();
  if(!nom || !prenom){ afficherAlerte('alerteModal', "Nom et prénom sont obligatoires."); return; }
  await db.collection('enfants').add({ membreId, nom, prenom, dateNaissance, ecole, classe });
  fermerModal();
  voirFicheMembre(membreId);
}

async function chargerJournalEnfant(enfantId, containerId){
  const zone = document.getElementById(containerId);
  if(!zone) return;
  const snap = await db.collection('journal_entries').where('enfantId','==',enfantId).get();
  if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucune entrée pour le moment.</p>'; return; }
  const entrees = snap.docs
    .map(doc => doc.data())
    .sort((a, b) => (b.dateCreation?.toMillis?.() || 0) - (a.dateCreation?.toMillis?.() || 0));
  let html = '<div class="journal-timeline">';
  entrees.forEach(j => {
    html += `<div class="journal-entry">
      <div class="journal-entry-head">
        <span class="pill pill-categorie">${esc(j.categorie)}</span>
        <span class="small-muted">${esc(j.dateAffichage)} — ${esc(j.auteur)}</span>
      </div>
      <p style="white-space:pre-line;">${esc(j.contenu)}</p>
    </div>`;
  });
  html += '</div>';
  zone.innerHTML = html;
}

function ouvrirModalEntreeJournal(enfantId, membreId){
  const options = CATEGORIES_JOURNAL.map(c => `<option value="${c}">${c}</option>`).join('');
  ouvrirModal(`
    <h2>Ajouter au journal de classe</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Catégorie</label>
    <select id="jr_categorie">${options}</select>
    <label>Contenu</label>
    <textarea id="jr_contenu" rows="4" placeholder="Ce qui s'est passé, les progrès observés, les points d'attention..."></textarea>
    <div class="text-center mt-24">
      <button class="btn" onclick="enregistrerEntreeJournal(${jsArg(enfantId)},${jsArg(membreId)})">Enregistrer</button>
      <button class="btn btn-outline" onclick="fermerModal(); voirFicheMembre(${jsArg(membreId)})">Annuler</button>
    </div>
  `);
}

async function enregistrerEntreeJournal(enfantId, membreId){
  const categorie = document.getElementById('jr_categorie').value;
  const contenu = document.getElementById('jr_contenu').value.trim();
  if(!contenu){ afficherAlerte('alerteModal', "Merci de décrire l'entrée du journal."); return; }
  await db.collection('journal_entries').add({
    enfantId, membreId, categorie, contenu, auteur: 'Céline',
    dateAffichage: new Date().toLocaleDateString('fr-BE'),
    dateCreation: firebase.firestore.FieldValue.serverTimestamp()
  });
  fermerModal();
  voirFicheMembre(membreId);
}

function ouvrirModalAjoutMembre(){
  ouvrirModal(`
    <h2>Ajouter un membre</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Nom <span class="req">*</span></label><input id="am_nom">
    <label>Prénom <span class="req">*</span></label><input id="am_prenom">
    <label>Email <span class="req">*</span></label><input id="am_email" type="email">
    <label>Téléphone</label><input id="am_telephone">
    <label>Identifiant <span class="req">*</span></label><input id="am_username">
    <p class="field-hint">Uniquement lettres et chiffres, sans caractère spécial.</p>
    <label>Mot de passe (10 caractères min., sans caractère spécial) <span class="req">*</span></label>
    <div class="password-wrap">
      <input id="am_motdepasse" type="password">
      <button type="button" class="toggle-eye" onclick="togglePw('am_motdepasse', this)" aria-label="Afficher le mot de passe"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg></button>
    </div>
    <p class="note-obligatoire"><span class="req">*</span> Champs obligatoires</p>
    <div class="text-center mt-24">
      <button class="btn" onclick="creerMembreManuel()">Créer le membre</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function creerMembreManuel(){
  const nom = document.getElementById('am_nom').value.trim();
  const prenom = document.getElementById('am_prenom').value.trim();
  const email = document.getElementById('am_email').value.trim();
  const telephone = document.getElementById('am_telephone').value.trim();
  const username = document.getElementById('am_username').value.trim();
  const motdepasse = document.getElementById('am_motdepasse').value;

  if(!nom || !prenom || !email || !username || motdepasse.length < 10 || /[^a-zA-Z0-9]/.test(motdepasse)){
    afficherAlerte('alerteModal', "Vérifiez les champs : mot de passe 10 caractères min., sans caractère spécial.");
    return;
  }
  if(/[^a-zA-Z0-9]/.test(username)){
    afficherAlerte('alerteModal', "L'identifiant ne peut contenir que des lettres et des chiffres, sans caractère spécial.");
    return;
  }
  try{
    const uid = await creerCompteMembre(username, motdepasse, 'membre');
    await db.collection('users').doc(uid).set({ username, role:'membre', email, mdpParDefaut:true, derniereConnexion:null, dateCreation: firebase.firestore.FieldValue.serverTimestamp() });
    await db.collection('passwords_vault').doc(uid).set({ nom, prenom, username, motdepasse, role:'membre', derniereConnexion:null });
    await db.collection('membres').doc(uid).set({ nom, prenom, email, telephone, username, enfants:[], derniereConnexion:null, dateCreation: firebase.firestore.FieldValue.serverTimestamp() });
    fermerModal();
    chargerMembres();
  }catch(err){
    afficherAlerte('alerteModal', traduireErreur(err));
  }
}

/* ---------------------- ONGLET PLANNING ---------------------- */
async function chargerPlanning(){
  const zone = document.getElementById('listePlanning');
  if(!zone) return;
  zone.innerHTML = '<p class="small-muted">Chargement...</p>';
  const snap = await db.collection('planning_disponibilites').orderBy('date','asc').get();
  if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucune disponibilité définie.</p>'; return; }
  let rows = '';
  for(const doc of snap.docs){
    const p = doc.data();
    const resaSnap = await db.collection('reservations').where('disponibiliteId','==',doc.id).where('statut','==','confirmee').get();
    rows += `<tr>
      <td>${esc(p.date)}</td><td>${esc(p.heureDebut)} - ${esc(p.heureFin)}</td>
      <td>${resaSnap.size} / ${esc(p.placesMax)}</td>
      <td><button class="btn btn-sm btn-danger" onclick="supprimerCreneau(${jsArg(doc.id)})">Supprimer</button></td>
    </tr>`;
  }
  zone.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Horaire</th><th>Places</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function ouvrirModalCreneau(){
  ouvrirModal(`
    <h2>Ajouter un créneau</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Date</label><input id="cr_date" type="date">
    <label>Heure de début</label><input id="cr_debut" type="time">
    <label>Heure de fin</label><input id="cr_fin" type="time">
    <label>Nombre de places</label><input id="cr_places" type="number" min="1" value="1">
    <div class="text-center mt-24">
      <button class="btn" onclick="creerCreneau()">Ajouter</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function creerCreneau(){
  const date = document.getElementById('cr_date').value;
  const heureDebut = document.getElementById('cr_debut').value;
  const heureFin = document.getElementById('cr_fin').value;
  const placesMax = parseInt(document.getElementById('cr_places').value || '1', 10);
  if(!date || !heureDebut || !heureFin){
    afficherAlerte('alerteModal', "Merci de compléter la date et les horaires.");
    return;
  }
  await db.collection('planning_disponibilites').add({ date, heureDebut, heureFin, placesMax });
  fermerModal();
  chargerPlanning();
}

async function supprimerCreneau(id){
  if(!confirm("Supprimer ce créneau ?")) return;
  await db.collection('planning_disponibilites').doc(id).delete();
  chargerPlanning();
}

/* ---------------------- ONGLET COMPTA ---------------------- */
async function chargerCompta(){
  chargerRecettes();
  const zoneAchats = document.getElementById('listeAchats');
  const zoneVentes = document.getElementById('listeVentes');
  if(!zoneAchats || !zoneVentes) return;

  const achatsSnap = await db.collection('compta_achats').orderBy('date','desc').get();
  let rowsA = '';
  let sansNumero = 0;
  achatsSnap.forEach(doc => {
    const a = doc.data();
    if(!a.numeroAchat) sansNumero++;
    const amo = a.amortissable ? `Amorti sur ${esc(a.dureeAns)} an(s)` : 'Charge directe';
    rowsA += `<tr><td><strong>${esc(a.numeroAchat || '—')}</strong></td><td>${esc(a.date)}</td><td>${esc(a.fournisseur)}</td><td>${esc(formatMontant(a.montantTVAC))}</td><td>${esc(a.categorie)}</td><td>${esc(a.deductibilite)}%</td><td><strong>${esc(formatMontant(partDeductible(a).total))}</strong>${a.amortissable ? `<br><span class="small-muted">${esc(formatMontant(partDeductible(a).parAn))} / an</span>` : ''}</td><td>${amo}</td>
      <td class="actions-cell"><button class="btn btn-sm btn-outline" onclick="ouvrirModalAchat(${jsArg(doc.id)})">Modifier</button>
      <button class="btn btn-sm btn-danger" onclick="supprimerAchat(${jsArg(doc.id)})">Supprimer</button></td></tr>`;
  });
  const bandeauNumeros = sansNumero
    ? `<div class="alert alert-error mb-24">${sansNumero} achat(s) sans numéro. <button class="btn btn-sm" onclick="numeroterAchatsManquants()">Leur attribuer un numéro</button></div>`
    : '';
  zoneAchats.innerHTML = achatsSnap.empty ? '<p class="small-muted">Aucun achat enregistré.</p>' :
    `${bandeauNumeros}<div class="table-wrap"><table><thead><tr><th>N° achat</th><th>Date</th><th>Fournisseur</th><th>Montant TVAC</th><th>Catégorie</th><th>Déductibilité</th><th>Montant déductible</th><th>Amortissement</th><th></th></tr></thead><tbody>${rowsA}</tbody></table></div>
    <p class="small-muted">Recopie le n° d'achat sur la facture papier pour la retrouver facilement.</p>`;

  const ventesSnap = await db.collection('compta_ventes').orderBy('date','desc').get();
  let rowsV = '';
  ventesSnap.forEach(doc => {
    const v = doc.data();
    rowsV += `<tr><td><strong>${esc(v.numeroFacture)}</strong></td><td>${esc(v.date)}</td><td>${esc(v.client)}</td><td>${esc(v.description)}</td><td>${esc(formatMontant(v.montant))}</td>
      <td class="actions-cell"><button class="btn btn-sm btn-outline" onclick="ouvrirModalVente(${jsArg(doc.id)})">Modifier</button>
      <button class="btn btn-sm btn-danger" onclick="supprimerVente(${jsArg(doc.id)})">Supprimer</button></td></tr>`;
  });
  zoneVentes.innerHTML = ventesSnap.empty ? '<p class="small-muted">Aucune vente enregistrée.</p>' :
    `<div class="table-wrap"><table><thead><tr><th>N° facture</th><th>Date</th><th>Client</th><th>Description</th><th>Montant</th><th></th></tr></thead><tbody>${rowsV}</tbody></table></div>`;

  const selectAnnee = document.getElementById('pl_annee');
  if(selectAnnee && !selectAnnee.dataset.rempli){
    selectAnnee.innerHTML = genererOptionsAnnees();
    selectAnnee.dataset.rempli = '1';
  }
  calculerPL();
  chargerParametresCategories();
}

/* ---- Catégories de charges (nom, % déductibilité, amortissement) ---- */
/* Gérées dans la section "Paramètres" repliable en bas de l'onglet Compta */
async function recupererCategories(){
  const snap = await db.collection('compta_categories').orderBy('nom').get();
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

async function chargerParametresCategories(){
  const zone = document.getElementById('listeCategories');
  if(!zone) return;
  const categories = await recupererCategories();
  let rows = categories.map(c => `<tr>
    <td>${esc(c.nom)}</td><td>${esc(c.deductibilite)}%</td>
    <td>${c.amortissable ? 'Oui — ' + esc(c.dureeAns) + ' an(s)' : 'Non'}</td>
    <td><button class="btn btn-sm btn-danger" onclick="supprimerCategorie(${jsArg(c.id)})">Supprimer</button></td>
  </tr>`).join('');
  if(!rows) rows = '<tr><td colspan="4" class="small-muted">Aucune catégorie pour le moment.</td></tr>';
  zone.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Nom</th><th>Déductibilité</th><th>Amortissement</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

async function creerCategorie(){
  const nom = document.getElementById('cat_nom').value.trim();
  const deductibilite = parseFloat(document.getElementById('cat_deductibilite').value || '100');
  const amortissable = document.getElementById('cat_amortissable').checked;
  const dureeAns = amortissable ? parseInt(document.getElementById('cat_duree').value || '1', 10) : 1;
  if(!nom){ afficherAlerte('alerteCategorie', "Merci de donner un nom à la catégorie."); return; }
  await db.collection('compta_categories').add({ nom, deductibilite, amortissable, dureeAns });
  document.getElementById('cat_nom').value = '';
  document.getElementById('cat_deductibilite').value = '100';
  document.getElementById('cat_amortissable').checked = false;
  document.getElementById('cat_duree_wrap').classList.add('hidden');
  masquerAlerte('alerteCategorie');
  chargerParametresCategories();
}

async function supprimerCategorie(id){
  if(!confirm("Supprimer cette catégorie ? (les achats déjà enregistrés ne sont pas modifiés)")) return;
  await db.collection('compta_categories').doc(id).delete();
  chargerParametresCategories();
}

/* ---- Outils communs compta ---- */
/* Part déductible d'un achat (V29) : montant TVAC × % de déductibilité.
   Bien amortissable : montant étalé sur la durée, puis × %. */
function partDeductible(a){
  const montant = Number(a.montantTVAC) || 0;
  const pct = (a.deductibilite ?? 100) / 100;
  const duree = a.amortissable ? (Number(a.dureeAns) || 1) : 1;
  return { total: Math.round(montant * pct * 100) / 100, parAn: Math.round(montant / duree * pct * 100) / 100, duree };
}
/* Charge déductible d'un achat pour une année donnée (0 si hors période) */
function chargeDeLAnnee(a, annee){
  const anneeAchat = anneeDe(a.date);
  const p = partDeductible(a);
  if(a.amortissable) return (annee >= anneeAchat && annee < anneeAchat + p.duree) ? p.parAn : 0;
  return anneeAchat === annee ? p.total : 0;
}
function formatMontant(m){
  const n = Number(m);
  return isNaN(n) ? '' : n.toLocaleString('fr-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

/* Compteur annuel (transaction) : renvoie le prochain numéro et le réserve */
async function prochainNumero(nomCompteur, annee){
  const compteurRef = db.collection('config').doc(nomCompteur + '_' + annee);
  return db.runTransaction(async (t) => {
    const doc = await t.get(compteurRef);
    const nouveau = (doc.exists ? doc.data().dernier : 0) + 1;
    t.set(compteurRef, { dernier: nouveau });
    return nouveau;
  });
}

/* Si on supprime le dernier numéro de l'année, le compteur recule d'un cran
   (le numéro sera réutilisé). Renvoie true si c'était bien le dernier. */
async function libererDernierNumero(nomCompteur, annee, rang){
  const compteurRef = db.collection('config').doc(nomCompteur + '_' + annee);
  return db.runTransaction(async (t) => {
    const doc = await t.get(compteurRef);
    if(doc.exists && doc.data().dernier === rang){ t.set(compteurRef, { dernier: rang - 1 }); return true; }
    return false;
  });
}

/* Achats : "A2026-001". Ventes : "2026 001" (format existant conservé). */
function formaterNumeroAchat(annee, rang){ return 'A' + annee + '-' + String(rang).padStart(3,'0'); }
function rangDepuisNumero(numero){ const m = String(numero || '').match(/(\d+)$/); return m ? parseInt(m[1], 10) : null; }
function anneeDe(date){ const a = parseInt(String(date || '').slice(0,4), 10); return isNaN(a) ? new Date().getFullYear() : a; }

/* ---- Achats ---- */
async function ouvrirModalAchat(achatId){
  const categories = await recupererCategories();
  let a = {};
  if(achatId){
    const snap = await db.collection('compta_achats').doc(achatId).get();
    a = snap.exists ? snap.data() : {};
  }
  let options = categories.map(c => `<option value="${esc(c.id)}" ${achatId && c.nom === a.categorie ? 'selected' : ''}>${esc(c.nom)} (${esc(c.deductibilite)}%${c.amortissable ? ', amorti sur '+esc(c.dureeAns)+' an(s)' : ''})</option>`).join('');
  if(achatId) options = `<option value="" selected>Garder : ${esc(a.categorie)} (${esc(a.deductibilite)}%)</option>` + options.replace(/ selected>/g,'>');
  if(!options) options = '<option value="">— Aucune catégorie —</option>';
  ouvrirModal(`
    <h2>${achatId ? 'Modifier l\'achat ' + esc(a.numeroAchat || '') : 'Ajouter un achat'}</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Date</label><input id="ac_date" type="date" value="${esc(a.date || new Date().toISOString().slice(0,10))}">
    <label>Fournisseur</label><input id="ac_fournisseur" value="${esc(a.fournisseur)}">
    <label>Montant TVAC (€)</label><input id="ac_montant" type="number" step="0.01" value="${esc(a.montantTVAC ?? '')}">
    <label>Catégorie</label>
    <select id="ac_categorie">${options}</select>
    ${categories.length || achatId ? '' : '<p class="small-muted">Aucune catégorie créée : ferme cette fenêtre et ouvre "Paramètres" en bas de la page Compta pour en ajouter une.</p>'}
    <div class="text-center mt-24">
      <button class="btn" onclick="enregistrerAchat(${jsArg(achatId || '')})">${achatId ? 'Enregistrer' : 'Ajouter'}</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function enregistrerAchat(achatId){
  const date = document.getElementById('ac_date').value;
  const fournisseur = document.getElementById('ac_fournisseur').value.trim();
  const montantTVAC = parseFloat(document.getElementById('ac_montant').value || '0');
  const categorieId = document.getElementById('ac_categorie').value;
  if(!date || !fournisseur || !montantTVAC){ afficherAlerte('alerteModal', "Merci de compléter la date, le fournisseur et le montant."); return; }
  if(!categorieId && !achatId){ afficherAlerte('alerteModal', "Merci de choisir une catégorie (à créer dans Paramètres si besoin)."); return; }

  const donnees = { date, fournisseur, montantTVAC };
  if(categorieId){
    const cat = (await db.collection('compta_categories').doc(categorieId).get()).data();
    Object.assign(donnees, { categorie: cat.nom, deductibilite: cat.deductibilite, amortissable: cat.amortissable, dureeAns: cat.dureeAns });
  }
  try{
    if(achatId){
      await db.collection('compta_achats').doc(achatId).update(donnees);
    }else{
      const annee = anneeDe(date);
      donnees.numeroAchat = formaterNumeroAchat(annee, await prochainNumero('compteur_achats', annee));
      await db.collection('compta_achats').add(donnees);
      alert("Achat enregistré sous le n° " + donnees.numeroAchat + ".\nRecopie ce numéro sur la facture papier.");
    }
    fermerModal();
    chargerCompta();
  }catch(err){ afficherAlerte('alerteModal', traduireErreur(err)); }
}

async function supprimerAchat(achatId){
  const ref = db.collection('compta_achats').doc(achatId);
  const a = (await ref.get()).data() || {};
  if(!confirm(`Supprimer l'achat ${a.numeroAchat || ''} — ${a.fournisseur || ''}, ${formatMontant(a.montantTVAC)} du ${a.date || ''} ?\nCette action est définitive.`)) return;
  await ref.delete();
  if(a.numeroAchat) await libererDernierNumero('compteur_achats', anneeDe(a.date), rangDepuisNumero(a.numeroAchat));
  chargerCompta();
}

/* Donne un numéro aux anciens achats encodés avant la numérotation, dans l'ordre des dates */
async function numeroterAchatsManquants(){
  const snap = await db.collection('compta_achats').orderBy('date','asc').get();
  const aNumeroter = snap.docs.filter(d => !d.data().numeroAchat);
  if(!aNumeroter.length) return;
  if(!confirm(aNumeroter.length + " achat(s) vont recevoir un numéro, dans l'ordre des dates. Continuer ?")) return;
  for(const d of aNumeroter){
    const annee = anneeDe(d.data().date);
    await d.ref.update({ numeroAchat: formaterNumeroAchat(annee, await prochainNumero('compteur_achats', annee)) });
  }
  chargerCompta();
}

/* ---- Ventes ---- */
async function ouvrirModalVente(venteId){
  let v = {};
  if(venteId){
    const snap = await db.collection('compta_ventes').doc(venteId).get();
    v = snap.exists ? snap.data() : {};
  }
  ouvrirModal(`
    <h2>${venteId ? 'Modifier la facture ' + esc(v.numeroFacture) : 'Ajouter une vente'}</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Date</label><input id="ve_date" type="date" value="${esc(v.date || new Date().toISOString().slice(0,10))}">
    <label>Client</label><input id="ve_client" value="${esc(v.client)}">
    <label>Description</label><input id="ve_description" value="${esc(v.description)}">
    <label>Montant (€)</label><input id="ve_montant" type="number" step="0.01" value="${esc(v.montant ?? '')}">
    ${venteId ? '<p class="small-muted">Le numéro de facture ne change pas.</p>' : ''}
    <div class="text-center mt-24">
      <button class="btn" onclick="enregistrerVente(${jsArg(venteId || '')})">${venteId ? 'Enregistrer' : 'Ajouter'}</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function enregistrerVente(venteId){
  const date = document.getElementById('ve_date').value;
  const client = document.getElementById('ve_client').value.trim();
  const description = document.getElementById('ve_description').value.trim();
  const montant = parseFloat(document.getElementById('ve_montant').value || '0');
  if(!date || !client || !description){ afficherAlerte('alerteModal', "Merci de compléter la date, le client et la description."); return; }
  try{
    if(venteId){
      await db.collection('compta_ventes').doc(venteId).update({ date, client, description, montant });
    }else{
      const annee = anneeDe(date);
      const numeroFacture = annee + ' ' + String(await prochainNumero('compteur_factures', annee)).padStart(3,'0');
      await db.collection('compta_ventes').add({ date, client, description, montant, numeroFacture });
    }
    fermerModal();
    chargerCompta();
  }catch(err){ afficherAlerte('alerteModal', traduireErreur(err)); }
}

/* Une facture de vente ne peut être supprimée que si c'est la dernière de l'année :
   la numérotation des factures doit rester continue, sans trou. */
async function supprimerVente(venteId){
  const ref = db.collection('compta_ventes').doc(venteId);
  const v = (await ref.get()).data() || {};
  const annee = anneeDe(v.date);
  const compteur = await db.collection('config').doc('compteur_factures_' + annee).get();
  const rang = rangDepuisNumero(v.numeroFacture);
  if(!compteur.exists || compteur.data().dernier !== rang){
    alert("La facture " + v.numeroFacture + " n'est pas la dernière de " + annee + ".\nPour garder une numérotation sans trou, corrige-la avec « Modifier », ou établis une note de crédit.");
    return;
  }
  if(!confirm(`Supprimer la facture ${v.numeroFacture} — ${v.client || ''}, ${formatMontant(v.montant)} ?\nLe numéro sera réutilisé pour la prochaine facture.`)) return;
  await ref.delete();
  await libererDernierNumero('compteur_factures', annee, rang);
  chargerCompta();
}

/* ---- Livre des recettes (V26) ----
   Journal chronologique des sommes encaissées pour l'activité.
   Numéro continu par année : R2026-001. On ne supprime que la dernière recette
   de l'année ; les autres sont annulées (le numéro reste, le montant ne compte plus).
   Chaque création, modification ou annulation est notée dans "historique". */
const MODES_PAIEMENT = ['Virement', 'Espèces', 'Bancontact', 'Payconiq', 'Autre'];

function formaterNumeroRecette(annee, rang){ return 'R' + annee + '-' + String(rang).padStart(3,'0'); }
function auteurActuel(){ const u = auth.currentUser; return u ? (u.email || '').replace('@celinelaruelle.local','') : 'inconnu'; }
function ligneHistorique(action, detail){ return { le: new Date().toISOString(), par: auteurActuel(), action, detail: detail || '' }; }

function remplirAnneesRecettes(){
  const sel = document.getElementById('rec_annee');
  if(!sel || sel.options.length) return;
  const an = new Date().getFullYear();
  for(let a = an + 1; a >= an - 6; a--) sel.add(new Option(a, a, false, a === an));
}

async function recettesDeLAnnee(annee){
  const snap = await db.collection('compta_recettes').get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(r => anneeDe(r.date) === annee)
    .sort((a, b) => (rangDepuisNumero(a.numero) || 0) - (rangDepuisNumero(b.numero) || 0));
}

async function chargerRecettes(){
  const zone = document.getElementById('listeRecettes');
  if(!zone) return;
  remplirAnneesRecettes();
  const annee = parseInt(document.getElementById('rec_annee').value, 10);
  const recettes = await recettesDeLAnnee(annee);
  if(!recettes.length){
    zone.innerHTML = `<p class="small-muted">Aucune recette en ${annee}.</p>`;
    document.getElementById('totauxRecettes').innerHTML = '';
    return;
  }
  let rows = '';
  recettes.forEach(r => {
    const annulee = r.statut === 'annulee';
    rows += `<tr${annulee ? ' class="recette-annulee"' : ''}>
      <td><strong>${esc(r.numero)}</strong></td><td>${esc(r.date)}</td><td>${esc(r.client)}</td><td>${esc(r.description)}</td>
      <td>${esc(r.refPiece || '—')}</td><td>${esc(r.modePaiement)}</td><td>${esc(formatMontant(r.montant))}</td>
      <td class="actions-cell">${annulee
        ? `<span class="pill pill-attente">Annulée</span>`
        : `<button class="btn btn-sm btn-outline" onclick="ouvrirModalRecette(${jsArg(r.id)})">Modifier</button>
           <button class="btn btn-sm btn-danger" onclick="supprimerRecette(${jsArg(r.id)})">Supprimer</button>`}
        <button class="btn btn-sm btn-outline" onclick="voirHistoriqueRecette(${jsArg(r.id)})">Historique</button></td></tr>`;
  });
  zone.innerHTML = `<div class="table-wrap"><table><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Prestation</th><th>Pièce</th><th>Paiement</th><th>Montant</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;

  // Totaux : année, par mode de paiement, par mois
  const valides = recettes.filter(r => r.statut !== 'annulee');
  const total = valides.reduce((s, r) => s + (Number(r.montant) || 0), 0);
  const parMode = {}; const parMois = Array(12).fill(0);
  valides.forEach(r => {
    parMode[r.modePaiement] = (parMode[r.modePaiement] || 0) + (Number(r.montant) || 0);
    const m = parseInt(String(r.date).slice(5,7), 10); if(m >= 1 && m <= 12) parMois[m-1] += Number(r.montant) || 0;
  });
  const mois = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  document.getElementById('totauxRecettes').innerHTML = `
    <div class="grid-2">
      <div class="card"><h3>Total ${annee}</h3><p class="stat-number" style="font-size:2rem;">${esc(formatMontant(total))}</p>
        <p class="small-muted">${valides.length} recette(s) · ${recettes.length - valides.length} annulée(s)</p>
        <div class="table-wrap"><table><thead><tr><th>Mode de paiement</th><th>Total</th></tr></thead><tbody>
          ${Object.keys(parMode).sort().map(k => `<tr><td>${esc(k)}</td><td>${esc(formatMontant(parMode[k]))}</td></tr>`).join('')}
        </tbody></table></div></div>
      <div class="card"><h3>Par mois</h3><div class="table-wrap"><table><thead><tr><th>Mois</th><th>Total</th></tr></thead><tbody>
        ${parMois.map((v, i) => v ? `<tr><td>${mois[i]}</td><td>${esc(formatMontant(v))}</td></tr>` : '').join('')}
      </tbody></table></div></div>
    </div>`;
}

async function ouvrirModalRecette(recetteId){
  let r = { date: new Date().toISOString().slice(0,10), modePaiement: 'Virement' };
  if(recetteId){ const snap = await db.collection('compta_recettes').doc(recetteId).get(); r = snap.data() || r; }
  const ventes = await db.collection('compta_ventes').get();
  const numerosFactures = ventes.docs.map(d => d.data().numeroFacture).filter(Boolean).sort().reverse();
  ouvrirModal(`
    <h2>${recetteId ? 'Modifier la recette ' + esc(r.numero) : 'Ajouter une recette'}</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Date d'encaissement</label><input id="re_date" type="date" value="${esc(r.date)}">
    <label>Client</label><input id="re_client" value="${esc(r.client)}" placeholder="Nom du client">
    <label>Prestation</label><input id="re_description" value="${esc(r.description)}" placeholder="Ex. Séance de coaching scolaire">
    <label>Pièce justificative (facultatif)</label><input id="re_piece" value="${esc(r.refPiece)}" list="re_factures" placeholder="N° de facture ou de reçu">
    <datalist id="re_factures">${numerosFactures.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <label>Mode de paiement</label>
    <select id="re_mode">${MODES_PAIEMENT.map(m => `<option ${m === r.modePaiement ? 'selected' : ''}>${m}</option>`).join('')}</select>
    <label>Montant reçu (€)</label><input id="re_montant" type="number" step="0.01" min="0" value="${esc(r.montant ?? '')}">
    ${recetteId ? `<label>Motif de la modification</label><input id="re_motif" placeholder="Ex. erreur de montant">
      <p class="field-hint">Le numéro ne change pas. L'ancienne version est gardée dans l'historique.</p>` : ''}
    <div class="text-center mt-24">
      <button class="btn" onclick="enregistrerRecette(${jsArg(recetteId || '')})">${recetteId ? 'Enregistrer' : 'Ajouter'}</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function enregistrerRecette(recetteId){
  const v = id => document.getElementById(id).value.trim();
  const donnees = { date: v('re_date'), client: v('re_client'), description: v('re_description'),
                    refPiece: v('re_piece'), modePaiement: v('re_mode'), montant: Math.round(parseFloat(v('re_montant') || '0') * 100) / 100 };
  if(!donnees.date || !donnees.client || !donnees.description || !(donnees.montant > 0)){
    afficherAlerte('alerteModal', "Merci de compléter la date, le client, la prestation et un montant supérieur à 0."); return;
  }
  try{
    if(recetteId){
      const motif = v('re_motif');
      if(!motif){ afficherAlerte('alerteModal', "Merci d'indiquer le motif de la modification."); return; }
      const ref = db.collection('compta_recettes').doc(recetteId);
      const avant = (await ref.get()).data();
      if(anneeDe(donnees.date) !== anneeDe(avant.date)){ afficherAlerte('alerteModal', "La date doit rester dans la même année que le numéro " + avant.numero + "."); return; }
      const changes = ['date','client','description','refPiece','modePaiement','montant']
        .filter(k => String(avant[k] ?? '') !== String(donnees[k] ?? ''))
        .map(k => `${k} : ${avant[k] ?? ''} devient ${donnees[k]}`).join(' ; ');
      await ref.update({ ...donnees, historique: firebase.firestore.FieldValue.arrayUnion(ligneHistorique('modification', motif + (changes ? ' (' + changes + ')' : ''))) });
    }else{
      const annee = anneeDe(donnees.date);
      donnees.numero = formaterNumeroRecette(annee, await prochainNumero('compteur_recettes', annee));
      donnees.statut = 'valide';
      donnees.historique = [ligneHistorique('création')];
      await db.collection('compta_recettes').add(donnees);
      const sel = document.getElementById('rec_annee'); if(sel) sel.value = annee;
    }
    fermerModal();
    chargerRecettes();
  }catch(err){ afficherAlerte('alerteModal', traduireErreur(err)); }
}

/* Dernière recette de l'année : suppression réelle (le numéro est réutilisé).
   Autre recette : annulation tracée, pour garder la numérotation continue. */
async function supprimerRecette(recetteId){
  const ref = db.collection('compta_recettes').doc(recetteId);
  const r = (await ref.get()).data() || {};
  const annee = anneeDe(r.date); const rang = rangDepuisNumero(r.numero);
  const compteur = await db.collection('config').doc('compteur_recettes_' + annee).get();
  const estDerniere = compteur.exists && compteur.data().dernier === rang;
  if(estDerniere){
    if(!confirm(`Supprimer la recette ${r.numero} — ${r.client}, ${formatMontant(r.montant)} ?\nC'est la dernière de ${annee} : son numéro sera réutilisé.`)) return;
    await ref.delete();
    await libererDernierNumero('compteur_recettes', annee, rang);
  }else{
    const motif = prompt(`La recette ${r.numero} n'est pas la dernière de ${annee}.\nElle sera annulée : le numéro reste dans le livre, le montant ne compte plus.\n\nMotif de l'annulation :`);
    if(motif === null) return;
    if(!motif.trim()){ alert("Le motif est obligatoire."); return; }
    await ref.update({ statut: 'annulee', historique: firebase.firestore.FieldValue.arrayUnion(ligneHistorique('annulation', motif.trim())) });
  }
  chargerRecettes();
}

async function voirHistoriqueRecette(recetteId){
  const r = (await db.collection('compta_recettes').doc(recetteId).get()).data() || {};
  const lignes = (r.historique || []).map(h => `<tr><td>${esc(new Date(h.le).toLocaleString('fr-BE'))}</td><td>${esc(h.par)}</td><td>${esc(h.action)}</td><td>${esc(h.detail)}</td></tr>`).join('');
  ouvrirModal(`<h2>Historique ${esc(r.numero)}</h2>
    <div class="table-wrap"><table><thead><tr><th>Quand</th><th>Qui</th><th>Action</th><th>Détail</th></tr></thead><tbody>${lignes || '<tr><td colspan="4">Aucun historique.</td></tr>'}</tbody></table></div>
    <div class="text-center mt-24"><button class="btn btn-outline" onclick="fermerModal()">Fermer</button></div>`);
}

/* Export CSV pour Excel (séparateur ; et virgule décimale, format belge) */
async function exporterRecettes(){
  const annee = parseInt(document.getElementById('rec_annee').value, 10);
  const recettes = await recettesDeLAnnee(annee);
  const cel = v => '"' + String(v ?? '').replace(/"/g,'""') + '"';
  const num = n => (Number(n) || 0).toFixed(2).replace('.', ',');
  const lignes = [['N°','Date','Client','Prestation','Pièce','Mode de paiement','Montant (€)','Statut'].map(cel).join(';')];
  let total = 0;
  recettes.forEach(r => {
    if(r.statut !== 'annulee') total += Number(r.montant) || 0;
    lignes.push([r.numero, r.date, r.client, r.description, r.refPiece, r.modePaiement, num(r.montant), r.statut === 'annulee' ? 'Annulée' : 'Valide'].map(cel).join(';'));
  });
  lignes.push(['','','','','','Total ' + annee, num(total), ''].map(cel).join(';'));
  const blob = new Blob(['\ufeff' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'livre-des-recettes-' + annee + '.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------------------- ONGLET BOUTIQUE ---------------------- */
/* V78 : boutique (admin et super admin).
   - Stock modifiable : -1 / +1 (vente en direct) ou nombre exact.
     Stock à 0 : le produit passe « En recommande » (les membres peuvent
     toujours commander). Si le produit est relié à un livre (livreId),
     le statut du livre sur la page publique suit (disponible / recommande).
   - Commandes : statut En attente / Remise en main propre / Envoyée / Annulée.
     Le stock baisse quand la commande est remise ou envoyée, et remonte si
     elle est annulée ensuite.
   - RGPD : l'adresse d'envoi est effacée 3 mois après l'envoi (au premier
     passage d'un admin dans l'onglet Boutique après cette date). */
const STATUTS_COMMANDE = { en_attente: 'En attente', remise: 'Remise en main propre', envoyee: 'Envoyée', annulee: 'Annulée' };
const JOURS_GARDE_ADRESSE = 90;
const FV = () => firebase.firestore.FieldValue;
function etatStock(p){ return p.stock == null ? '—' : (p.stock > 0 ? 'Disponible' : 'En recommande'); }

async function synchroLivre(produitId){
  const p = (await db.collection('boutique_produits').doc(produitId).get()).data();
  if(!p || !p.livreId || p.stock == null) return;
  await db.collection('livres').doc(p.livreId).update({ statut: p.stock > 0 ? 'disponible' : 'recommande' });
}
async function ajusterStock(produitId, delta){
  const ref = db.collection('boutique_produits').doc(produitId);
  const p = (await ref.get()).data();
  if(!p || p.stock == null) return 0;
  const avant = Number(p.stock) || 0, apres = Math.max(0, avant + delta); /* jamais sous 0 */
  await ref.update({ stock: apres });
  return apres - avant;
}
async function changerStock(produitId, delta){
  await ajusterStock(produitId, delta);
  await synchroLivre(produitId);
  chargerBoutique();
}
async function fixerStock(produitId){
  const v = parseInt(document.getElementById('stock_' + produitId).value, 10);
  if(isNaN(v) || v < 0){ alert('Indiquez un nombre positif ou 0.'); return; }
  await db.collection('boutique_produits').doc(produitId).update({ stock: v });
  await synchroLivre(produitId);
  chargerBoutique();
}

async function changerStatutCommande(commandeId){
  const nouveau = document.getElementById('st_' + commandeId).value;
  if(!STATUTS_COMMANDE[nouveau]) return;
  const ref = db.collection('commandes').doc(commandeId);
  const c = (await ref.get()).data();
  if(!c || c.statut === nouveau) return;
  const maj = { statut: nouveau, dateStatut: new Date().toISOString() };
  const sortie = nouveau === 'remise' || nouveau === 'envoyee';
  if(nouveau === 'envoyee') maj.dateEnvoi = new Date().toISOString();
  if(sortie && (c.stockDeduit == null || c.stockDeduit === false)){
    maj.stockDeduit = Math.abs(await ajusterStock(c.produitId, -(c.quantite || 1))); await synchroLivre(c.produitId);
  }
  if(nouveau === 'annulee' && c.stockDeduit != null && c.stockDeduit !== false){
    const rendu = typeof c.stockDeduit === 'number' ? c.stockDeduit : (c.quantite || 1);
    maj.stockDeduit = false;
    if(rendu > 0) await ajusterStock(c.produitId, rendu);
    await synchroLivre(c.produitId);
  }
  await ref.update(maj);
  chargerBoutique();
}

async function purgerAdresses(docs){
  const limite = Date.now() - JOURS_GARDE_ADRESSE * 86400000;
  for(const d of docs){
    const c = d.data();
    if(c.adresseLivraison && c.statut === 'envoyee' && c.dateEnvoi && new Date(c.dateEnvoi).getTime() < limite){
      await d.ref.update({ adresseLivraison: FV().delete(), adresseEffacee: new Date().toISOString() });
    }
  }
}

async function chargerBoutique(){
  const zoneProduits = document.getElementById('listeProduits');
  const zoneCommandes = document.getElementById('listeCommandes');
  if(!zoneProduits) return;

  const produitsSnap = await db.collection('boutique_produits').get();
  let rowsP = '';
  produitsSnap.forEach(doc => {
    const p = doc.data(); const id = jsArg(doc.id);
    rowsP += `<tr><td data-label="Produit">${esc(p.nom)}</td><td data-label="Prix">${esc(p.prix)} €</td><td data-label="État">${esc(etatStock(p))}</td>
      <td data-label="Stock">${p.stock == null ? '—' : `<span class="stock-outils">
        <button class="btn btn-sm btn-outline" onclick="changerStock(${id}, -1)" aria-label="Retirer un exemplaire (vente en direct)">−1</button>
        <input id="stock_${esc(doc.id)}" type="number" min="0" value="${esc(p.stock)}" aria-label="Stock">
        <button class="btn btn-sm btn-outline" onclick="changerStock(${id}, 1)" aria-label="Ajouter un exemplaire">+1</button>
        <button class="btn btn-sm" onclick="fixerStock(${id})">Enregistrer</button></span>`}</td>
      <td class="actions-cell" data-label=""><button class="btn btn-sm btn-danger" onclick="supprimerProduit(${id})">Supprimer</button></td></tr>`;
  });
  zoneProduits.innerHTML = produitsSnap.empty ? '<p class="small-muted">Aucun produit.</p>' :
    `<p class="small-muted">Vente en direct : cliquez sur −1. Un nouvel arrivage : +1 ou le nombre exact puis « Enregistrer ». À 0, le produit passe « En recommande ».</p>
    <div class="table-wrap"><table><thead><tr><th>Produit</th><th>Prix</th><th>État</th><th>Stock</th><th></th></tr></thead><tbody>${rowsP}</tbody></table></div>`;

  if(zoneCommandes){
    const commandesSnap = await db.collection('commandes').orderBy('date','desc').get();
    await purgerAdresses(commandesSnap.docs);
    let rowsC = '';
    for(const doc of commandesSnap.docs){
      const c = doc.data();
      const remise = c.modeRemise === 'bpost'
        ? 'Envoi bpost' + (c.adresseLivraison ? ' : ' + [c.adresseLivraison.rue, (c.adresseLivraison.codePostal || '') + ' ' + (c.adresseLivraison.localite || '')].join(', ') : (c.adresseEffacee ? ' (adresse effacée)' : ''))
        : (c.modeRemise === 'main' ? 'En main propre (Huy)' : '—');
      const total = typeof c.total === 'number' ? c.total.toLocaleString('fr-BE', { minimumFractionDigits: 2 }) + ' €' : '—';
      const options = Object.entries(STATUTS_COMMANDE).map(([k, l]) => `<option value="${k}"${c.statut === k ? ' selected' : ''}>${l}</option>`).join('');
      rowsC += `<tr><td data-label="Date">${esc(c.date)}</td><td data-label="Membre">${esc(c.membreNom || c.membreId)}</td><td data-label="Produit">${esc(c.produitNom)}</td><td data-label="Qté">${esc(c.quantite)}</td><td data-label="Remise">${esc(remise)}</td><td data-label="Total">${esc(total)}</td>
        <td data-label="Statut"><span class="stock-outils"><select id="st_${esc(doc.id)}" aria-label="Statut de la commande">${options}</select><button class="btn btn-sm" onclick="changerStatutCommande(${jsArg(doc.id)})">OK</button></span></td></tr>`;
    }
    zoneCommandes.innerHTML = commandesSnap.empty ? '<p class="small-muted">Aucune commande.</p>' :
      `<p class="small-muted">Le stock baisse quand une commande passe à « Remise en main propre » ou « Envoyée ». L'adresse d'envoi est effacée 3 mois après l'envoi.</p>
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>Membre</th><th>Produit</th><th>Qté</th><th>Remise</th><th>Total</th><th>Statut</th></tr></thead><tbody>${rowsC}</tbody></table></div>`;
  }
}

function ouvrirModalProduit(){
  ouvrirModal(`
    <h2>Ajouter un produit</h2>
    <label>Nom</label><input id="pr_nom">
    <label>Description</label><textarea id="pr_description" rows="2"></textarea>
    <label>Prix (€)</label><input id="pr_prix" type="number" step="0.01">
    <label>Type</label>
    <select id="pr_type"><option value="precommande">Précommande</option><option value="stock">En stock</option></select>
    <label>Stock disponible (laisser vide si précommande illimitée)</label><input id="pr_stock" type="number">
    <div class="text-center mt-24">
      <button class="btn" onclick="creerProduit()">Ajouter</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function creerProduit(){
  const nom = document.getElementById('pr_nom').value.trim();
  const description = document.getElementById('pr_description').value.trim();
  const prix = parseFloat(document.getElementById('pr_prix').value || '0');
  const type = document.getElementById('pr_type').value;
  const stockVal = document.getElementById('pr_stock').value;
  const stock = stockVal ? parseInt(stockVal,10) : null;
  if(!nom || !prix){ alert("Merci de compléter le nom et le prix."); return; }
  await db.collection('boutique_produits').add({ nom, description, prix, type, stock });
  fermerModal();
  chargerBoutique();
}

async function supprimerProduit(id){
  if(!confirm("Supprimer ce produit ?")) return;
  await db.collection('boutique_produits').doc(id).delete();
  chargerBoutique();
}

/* ---------------------- ONGLET BLOG ---------------------- */
/* Publication programmée (V23) : un article "publie" n'apparaît sur blog.html
   qu'à partir de sa datePublication. Brouillon = publie:false. */
const HEURE_PUBLICATION = { h: 20, m: 30 };   // dimanche 20h30
const ECART_JOURS = 7;                         // V38 : un article par semaine

function tsVersDate(v){
  if(!v) return null;
  if(typeof v.toDate === 'function') return v.toDate();
  if(typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = new Date(v); return isNaN(d) ? null : d;
}
function dateVersInputLocal(d){
  const p = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function formatDateHeure(d){
  return d ? d.toLocaleDateString('fr-BE', { weekday:'short', day:'2-digit', month:'2-digit', year:'numeric' }) + ' ' +
             d.toLocaleTimeString('fr-BE', { hour:'2-digit', minute:'2-digit' }) : '—';
}
function prochainDimancheSoir(apres){
  const d = new Date(apres); d.setHours(HEURE_PUBLICATION.h, HEURE_PUBLICATION.m, 0, 0);
  while(d.getDay() !== 0 || d <= apres) d.setDate(d.getDate() + 1);
  return d;
}
/* Prochain créneau libre : 2 semaines après le dernier article programmé, sinon dimanche prochain */
/* V38 : thèmes du blog, reliés à une page de services (maillage interne) */
const THEMES_BLOG = {
  '':        { libelle: '(aucun)' },
  methode:   { libelle: 'Méthode de travail', page: 'methode-de-travail.html', lien: 'La méthode de travail' },
  examens:   { libelle: 'Examens et interros', page: 'stress-examens.html', lien: 'Le stress des examens' },
  stress:    { libelle: 'Stress', page: 'stress-examens.html', lien: 'Le stress des examens' },
  confiance: { libelle: 'Confiance et motivation', page: 'confiance-en-soi.html', lien: 'La confiance en soi' },
  devoirs:   { libelle: 'Devoirs et parents', page: 'devoirs-parents.html', lien: 'Les devoirs sans conflit' },
  ceb:       { libelle: 'CEB et CE1D', page: 'ceb-ce1d.html', lien: 'Préparer le CEB et le CE1D' }
};
async function prochaineDateLibre(){
  const snap = await db.collection('blog_articles').get();
  let derniere = null;
  snap.forEach(doc => { const d = tsVersDate(doc.data().datePublication); if(d && (!derniere || d > derniere)) derniere = d; });
  const maintenant = new Date();
  if(!derniere || derniere < maintenant) return prochainDimancheSoir(maintenant);
  const d = new Date(derniere); d.setDate(d.getDate() + ECART_JOURS); d.setHours(HEURE_PUBLICATION.h, HEURE_PUBLICATION.m, 0, 0); return d;
}
function statutArticle(a){
  if(!a.publie) return { cle:'brouillon', html:'<span class="pill pill-attente">Brouillon</span>' };
  const d = tsVersDate(a.datePublication);
  if(d && d > new Date()) return { cle:'programme', html:'<span class="pill pill-categorie">Programmé</span>' };
  return { cle:'publie', html:'<span class="pill pill-valide">En ligne</span>' };
}

/* V62 : filtres au-dessus des colonnes de la liste des articles (titre,
   statut, thème, mois de mise en ligne). Le filtre est gardé quand la liste
   se recharge (après une modification). Tout le texte passe par esc(). */
let BLOG_ADMIN = [];
const FILTRE_BLOG = { texte: '', statut: '', theme: '', mois: '' };
const MOIS_FR = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
function cleMois(d){ return d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') : 'sans'; }
function libelleMois(cle){ if(cle === 'sans') return 'Sans date'; const [y, m] = cle.split('-'); return MOIS_FR[+m - 1] + ' ' + y; }
function sansAccent(t){ return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

async function chargerBlog(){
  const zone = document.getElementById('listeArticles');
  if(!zone) return;
  const snap = await db.collection('blog_articles').get();
  if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucun article pour le moment.</p>'; return; }
  BLOG_ADMIN = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    .map(a => ({ ...a, _date: tsVersDate(a.datePublication), _statut: statutArticle(a) }))
    .sort((a, b) => (b._date || tsVersDate(b.dateCreation) || 0) - (a._date || tsVersDate(a.dateCreation) || 0));
  const mois = [...new Set(BLOG_ADMIN.map(a => cleMois(a._date)))].sort();
  const sel = (id, options, valeur, titre) => `<select id="${id}" aria-label="${esc(titre)}">${options.map(([v, l]) => `<option value="${esc(v)}"${v === valeur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  zone.innerHTML = `<p class="small-muted mb-24">Un article programmé se met en ligne tout seul à la date indiquée. Rythme : le dimanche à 20h30 pour les parents, le mercredi à 20h30 pour les jeunes.</p>
    <div class="table-wrap table-filtres"><table><thead>
      <tr><th>Titre</th><th>Thème</th><th>Statut</th><th>Mise en ligne</th><th></th></tr>
      <tr class="ligne-filtres">
        <th><input id="fbTexte" type="search" placeholder="Chercher un titre" aria-label="Chercher un titre" value="${esc(FILTRE_BLOG.texte)}"></th>
        <th>${sel('fbTheme', [['', 'Tous les thèmes'], ...Object.entries(THEMES_BLOG).filter(([k]) => k).map(([k, t]) => [k, t.libelle]), ['aucun', '(aucun thème)']], FILTRE_BLOG.theme, 'Filtrer par thème')}</th>
        <th>${sel('fbStatut', [['', 'Tous les statuts'], ['brouillon', 'Non planifiés (brouillons)'], ['programme', 'Programmés'], ['publie', 'En ligne']], FILTRE_BLOG.statut, 'Filtrer par statut')}</th>
        <th>${sel('fbMois', [['', 'Tous les mois'], ...mois.map(m => [m, libelleMois(m)])], FILTRE_BLOG.mois, 'Filtrer par mois')}</th>
        <th><button type="button" class="btn btn-sm btn-outline" id="fbEffacer">Effacer les filtres</button></th>
      </tr>
    </thead><tbody id="corpsBlogAdmin"></tbody></table></div>
    <p class="small-muted mt-24" id="compteBlogAdmin"></p>`;
  const lier = (id, cle, evt) => document.getElementById(id).addEventListener(evt, e => { FILTRE_BLOG[cle] = e.target.value; afficherBlogAdmin(); });
  lier('fbTexte', 'texte', 'input'); lier('fbTheme', 'theme', 'change'); lier('fbStatut', 'statut', 'change'); lier('fbMois', 'mois', 'change');
  document.getElementById('fbEffacer').addEventListener('click', () => { Object.keys(FILTRE_BLOG).forEach(k => FILTRE_BLOG[k] = ''); chargerBlog(); });
  afficherBlogAdmin();
}

function afficherBlogAdmin(){
  const corps = document.getElementById('corpsBlogAdmin');
  if(!corps) return;
  const t = sansAccent(FILTRE_BLOG.texte.trim());
  const liste = BLOG_ADMIN.filter(a =>
    (!t || sansAccent(a.titre).includes(t)) &&
    (!FILTRE_BLOG.statut || a._statut.cle === FILTRE_BLOG.statut) &&
    (!FILTRE_BLOG.theme || (FILTRE_BLOG.theme === 'aucun' ? !a.theme : a.theme === FILTRE_BLOG.theme)) &&
    (!FILTRE_BLOG.mois || cleMois(a._date) === FILTRE_BLOG.mois));
  corps.innerHTML = liste.length ? liste.map(a => `<tr>
      <td data-label="Titre">${esc(a.titre)}</td>
      <td data-label="Thème">${esc((THEMES_BLOG[a.theme] || {}).libelle || '—')}</td>
      <td data-label="Statut">${a._statut.html}</td>
      <td data-label="Mise en ligne">${esc(a._date ? formatDateHeure(a._date) : (a.dateAffichage || '—'))}</td>
      <td class="actions-cell" data-label="">
        <button class="btn btn-sm btn-outline" onclick="ouvrirModalArticle(${jsArg(a.id)})">Modifier</button>
        ${a.publie
          ? `<button class="btn btn-sm btn-outline" onclick="depublierArticle(${jsArg(a.id)})">Repasser en brouillon</button>`
          : `<button class="btn btn-sm" onclick="ouvrirModalArticle(${jsArg(a.id)})">Programmer</button>`}
        <button class="btn btn-sm btn-danger" onclick="supprimerArticle(${jsArg(a.id)})">Supprimer</button>
      </td>
    </tr>`).join('') : '<tr><td colspan="5" class="small-muted">Aucun article ne correspond à ces filtres.</td></tr>';
  const n = { brouillon: 0, programme: 0, publie: 0 };
  BLOG_ADMIN.forEach(a => n[a._statut.cle]++);
  document.getElementById('compteBlogAdmin').textContent = `${liste.length} article${liste.length > 1 ? 's' : ''} affiché${liste.length > 1 ? 's' : ''} sur ${BLOG_ADMIN.length} : ${n.publie} en ligne, ${n.programme} programmé${n.programme > 1 ? 's' : ''}, ${n.brouillon} brouillon${n.brouillon > 1 ? 's' : ''}.`;
}

async function ouvrirModalArticle(articleId){
  let a = { titre:'', contenu:'', publie:false };
  if(articleId){
    const snap = await db.collection('blog_articles').doc(articleId).get();
    a = snap.data();
  }
  const dateProposee = tsVersDate(a.datePublication) || await prochaineDateLibre();
  ouvrirModal(`
    <h2>${articleId ? 'Modifier l\'article' : 'Nouvel article'}</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Titre</label><input id="bl_titre" value="${esc(a.titre)}">
    <label>Titre pour Google (facultatif, 60 caractères maximum)</label><input id="bl_titreseo" maxlength="60" value="${esc(a.titreSeo || '')}">
    <p class="field-hint">Vide : le titre de l'article est repris.</p>
    <label>Description pour Google (155 caractères maximum)</label><textarea id="bl_desc" rows="2" maxlength="155">${esc(a.description || '')}</textarea>
    <p class="field-hint">Le texte gris sous le titre dans les résultats Google. Vide : le « En bref » est repris (coupé à 155).</p>
    <label>En bref (2 ou 3 phrases)</label><textarea id="bl_enbref" rows="3" maxlength="320">${esc(a.enBref || '')}</textarea>
    <p class="field-hint">Réponse directe à la question du titre. Affichée en haut de l'article et reprise par Google.</p>
    <label>Thème</label><select id="bl_theme">${Object.entries(THEMES_BLOG).map(([k, t]) => `<option value="${esc(k)}"${(a.theme || '') === k ? ' selected' : ''}>${esc(t.libelle)}</option>`).join('')}</select>
    <p class="field-hint">Sert à proposer des articles proches et la bonne page de services en bas de l'article.</p>
    <label>Contenu</label><textarea id="bl_contenu" rows="12">${esc(a.contenu)}</textarea>
    <p class="field-hint">Une ligne vide sépare deux paragraphes.</p>
    <label>Image (facultatif)</label><input id="bl_image" value="${esc(a.image || '')}" placeholder="assets/mon-image.webp">
    <p class="field-hint">Adresse d'une image du site (dossier assets) ou lien https. Format conseillé : 1200 × 630.</p>
    <label>Document à télécharger (facultatif)</label><input id="bl_fichier" value="${esc(a.fichier || '')}" placeholder="assets/mon-document.pdf">
    <label>Mise en ligne le</label><input id="bl_date" type="datetime-local" value="${esc(dateVersInputLocal(dateProposee))}">
    <p class="field-hint">Date proposée : prochain dimanche libre à 20h30. Pour publier tout de suite, choisissez la date et l'heure du moment.</p>
    <div class="text-center mt-24">
      <button class="btn" onclick="enregistrerArticle(${jsArg(articleId||'')}, true)">${a.publie ? 'Enregistrer' : 'Programmer'}</button>
      ${a.publie ? '' : `<button class="btn btn-outline" onclick="enregistrerArticle(${jsArg(articleId||'')}, false)">Garder en brouillon</button>`}
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function enregistrerArticle(articleId, programmer){
  const titre = document.getElementById('bl_titre').value.trim();
  const contenu = document.getElementById('bl_contenu').value.trim();
  const dateSaisie = document.getElementById('bl_date').value;
  if(!titre || !contenu){ afficherAlerte('alerteModal', "Merci de compléter le titre et le contenu."); return; }
  if(programmer && !dateSaisie){ afficherAlerte('alerteModal', "Merci d'indiquer la date de mise en ligne."); return; }
  const image = (document.getElementById('bl_image')?.value || '').trim();
  if(image && !/^(assets\/[\w.\-]+|https:\/\/\S+)$/.test(image)){ afficherAlerte('alerteModal', "L'image doit être une adresse assets/... ou https://..."); return; }
  const enBref = (document.getElementById('bl_enbref')?.value || '').trim().slice(0, 320);
  const theme = document.getElementById('bl_theme')?.value || '';
  const fichier = (document.getElementById('bl_fichier')?.value || '').trim();
  if(fichier && !/^assets\/[\w.\-]+\.pdf$/.test(fichier)){ afficherAlerte('alerteModal', "Le document doit être un PDF du site : assets/....pdf"); return; }
  const titreSeo = (document.getElementById('bl_titreseo')?.value || '').trim().slice(0, 60);
  const description = (document.getElementById('bl_desc')?.value || '').trim().slice(0, 155);
  const donnees = { titre, titreSeo, description, contenu, image, enBref, theme: THEMES_BLOG[theme] ? theme : '', fichier };
  if(dateSaisie){
    const d = new Date(dateSaisie);
    donnees.datePublication = firebase.firestore.Timestamp.fromDate(d);
    donnees.dateAffichage = d.toLocaleDateString('fr-BE');
  }
  if(programmer) donnees.publie = true;
  try{
    if(articleId){
      await db.collection('blog_articles').doc(articleId).update(donnees);
    }else{
      await db.collection('blog_articles').add({ publie:false, ...donnees, dateCreation: firebase.firestore.FieldValue.serverTimestamp() });
    }
    fermerModal();
    chargerBlog();
  }catch(err){ afficherAlerte('alerteModal', traduireErreur(err)); }
}

async function depublierArticle(articleId){
  if(!confirm("Retirer cet article du blog et le repasser en brouillon ?")) return;
  await db.collection('blog_articles').doc(articleId).update({ publie:false });
  chargerBlog();
}

async function supprimerArticle(articleId){
  if(!confirm("Supprimer définitivement cet article ?")) return;
  await db.collection('blog_articles').doc(articleId).delete();
  chargerBlog();
}

/* ---------------------- ONGLET LIVRES ---------------------- */
async function chargerLivres(){
  const zone = document.getElementById('listeLivres');
  if(!zone) return;
  zone.innerHTML = '<p class="small-muted">Chargement...</p>';
  const snap = await db.collection('livres').orderBy('dateCreation','desc').get();
  if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucun livre pour le moment.</p>'; return; }
  const statutLabel = { bientot:'Bientôt disponible', precommande:'Précommande ouverte', disponible:'Disponible', recommande:'En recommande' };
  let rows = '';
  snap.forEach(doc => {
    const l = doc.data();
    rows += `<tr>
      <td>${esc(l.titre)}${l.code ? '<br><span class="small-muted">'+esc(l.code)+'</span>' : ''}</td>
      <td>${esc(statutLabel[l.statut] || l.statut)}</td>
      <td>${l.prix ? esc(l.prix) + ' €' : '—'}</td>
      <td>${l.publie ? '<span class="pill pill-valide">Publié</span>' : '<span class="pill pill-attente">Brouillon</span>'}</td>
      <td>
        <button class="btn btn-sm btn-outline" onclick="ouvrirModalLivre(${jsArg(doc.id)})">Modifier</button>
        <button class="btn btn-sm" onclick="basculerPublicationLivre(${jsArg(doc.id)}, ${!l.publie})">${l.publie ? 'Dépublier' : 'Publier'}</button>
        <button class="btn btn-sm btn-danger" onclick="supprimerLivre(${jsArg(doc.id)})">Supprimer</button>
      </td>
    </tr>`;
  });
  zone.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Titre</th><th>Statut</th><th>Prix</th><th>Publication</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

async function ouvrirModalLivre(livreId){
  let l = { titre:'', description:'', statut:'bientot', prix:'', code:'', couverture:'assets/livre-cover.webp' };
  if(livreId){
    const snap = await db.collection('livres').doc(livreId).get();
    l = snap.data();
  }
  ouvrirModal(`
    <h2>${livreId ? 'Modifier' : 'Nouveau'} livre</h2>
    <div id="alerteModal" class="alert alert-error hidden"></div>
    <label>Titre</label><input id="lv_titre" value="${esc(l.titre)}">
    <label>Description</label><textarea id="lv_description" rows="6">${esc(l.description)}</textarea>
    <label>Statut</label>
    <select id="lv_statut">
      <option value="bientot" ${l.statut==='bientot'?'selected':''}>Bientôt disponible</option>
      <option value="precommande" ${l.statut==='precommande'?'selected':''}>Précommande ouverte</option>
      <option value="disponible" ${l.statut==='disponible'?'selected':''}>Disponible</option>
      <option value="recommande" ${l.statut==='recommande'?'selected':''}>En recommande</option>
    </select>
    <label>Prix (€, optionnel)</label><input id="lv_prix" type="number" step="0.01" value="${esc(l.prix||'')}">
    <label>Code ISBN (ou référence interne)</label><input id="lv_code" value="${esc(l.code)}">
    <label>Image de couverture (chemin dans assets/)</label><input id="lv_couverture" value="${esc(l.couverture||'assets/livre-cover.webp')}">
    <p class="field-hint">Le fichier de couverture est déjà dans assets/livre-cover.webp — laissez ce champ tel quel sauf si vous ajoutez une autre image.</p>
    <div class="text-center mt-24">
      <button class="btn" onclick="enregistrerLivre(${jsArg(livreId||'')})">Enregistrer</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function enregistrerLivre(livreId){
  const titre = document.getElementById('lv_titre').value.trim();
  const description = document.getElementById('lv_description').value.trim();
  const statut = document.getElementById('lv_statut').value;
  const prixVal = document.getElementById('lv_prix').value;
  const prix = prixVal ? parseFloat(prixVal) : null;
  const code = document.getElementById('lv_code').value.trim();
  const couverture = document.getElementById('lv_couverture').value.trim() || 'assets/livre-cover.webp';
  if(!titre || !description){ afficherAlerte('alerteModal', "Merci de compléter le titre et la description."); return; }
  if(livreId){
    await db.collection('livres').doc(livreId).update({ titre, description, statut, prix, code, couverture });
  }else{
    await db.collection('livres').add({
      titre, description, statut, prix, code, couverture, publie:false,
      dateCreation: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
  fermerModal();
  chargerLivres();
}

async function basculerPublicationLivre(livreId, publie){
  await db.collection('livres').doc(livreId).update({ publie });
  chargerLivres();
}

async function supprimerLivre(livreId){
  if(!confirm("Supprimer définitivement ce livre ?")) return;
  await db.collection('livres').doc(livreId).delete();
  chargerLivres();
}

/* ---- P&L simplifié ---- */
async function calculerPL(){
  const zone = document.getElementById('resultatPL');
  if(!zone) return;
  const select = document.getElementById('pl_annee');
  const annee = parseInt((select ? select.value : '') || new Date().getFullYear(), 10);

  const [achatsSnap, ventesSnap] = await Promise.all([
    db.collection('compta_achats').get(),
    db.collection('compta_ventes').get()
  ]);

  let totalVentes = 0;
  ventesSnap.forEach(doc => {
    const v = doc.data();
    if(new Date(v.date).getFullYear() === annee) totalVentes += v.montant;
  });

  let totalCharges = 0;
  const parCategorie = {};
  achatsSnap.forEach(doc => {
    const a = doc.data();
    const charge = chargeDeLAnnee(a, annee);
    if(!charge) return;
    totalCharges += charge;
    const cle = (a.categorie || 'Sans catégorie') + '|' + (a.deductibilite ?? 100);
    const c = parCategorie[cle] || (parCategorie[cle] = { nom: a.categorie || 'Sans catégorie', pct: a.deductibilite ?? 100, brut: 0, deductible: 0, nb: 0 });
    c.brut += a.amortissable ? (Number(a.montantTVAC) || 0) / (Number(a.dureeAns) || 1) : (Number(a.montantTVAC) || 0);
    c.deductible += charge; c.nb++;
  });
  totalCharges = Math.round(totalCharges * 100) / 100;

  const resultat = totalVentes - totalCharges;
  zone.innerHTML = `
    <div class="grid-3">
      <div class="stat-card"><span class="stat-number">${formatMontant(totalVentes)}</span><p>Ventes ${annee}</p></div>
      <div class="stat-card"><span class="stat-number">${formatMontant(totalCharges)}</span><p>Charges déductibles ${annee}</p></div>
      <div class="stat-card"><span class="stat-number" style="color:${resultat>=0?'var(--ok)':'var(--error)'};">${formatMontant(resultat)}</span><p>Résultat net simplifié</p></div>
    </div>
    ${Object.keys(parCategorie).length ? `<h3 class="mt-24">Détail des charges ${annee}</h3>
    <div class="table-wrap"><table><thead><tr><th>Catégorie</th><th>Achats</th><th>Montant de l'année (TVAC)</th><th>Déductibilité</th><th>Montant déductible</th></tr></thead><tbody>
      ${Object.values(parCategorie).sort((x, y) => y.deductible - x.deductible).map(c => `<tr><td>${esc(c.nom)}</td><td>${c.nb}</td><td>${esc(formatMontant(c.brut))}</td><td>${esc(c.pct)}%</td><td><strong>${esc(formatMontant(c.deductible))}</strong></td></tr>`).join('')}
      <tr><td><strong>Total</strong></td><td></td><td><strong>${esc(formatMontant(Object.values(parCategorie).reduce((t, c) => t + c.brut, 0)))}</strong></td><td></td><td><strong>${esc(formatMontant(totalCharges))}</strong></td></tr>
    </tbody></table></div>
    <p class="small-muted">Biens amortissables : seule l'annuité de l'année est comptée.</p>` : ''}`;
  if(typeof afficherIPP === 'function') afficherIPP();   // V37 : cases de la déclaration IPP
}

function genererOptionsAnnees(){
  const courante = new Date().getFullYear();
  let options = '';
  for(let a = courante; a >= courante - 5; a--){
    options += `<option value="${a}">${a}</option>`;
  }
  return options;
}

/* ---------------------- ONGLET CONTENU DU SITE ---------------------- */
const CHAMPS_CONTENU = [
  { section:'Accueil', champs:[
    { cle:'accueil_eyebrow', label:'Accroche (au-dessus du titre)', type:'input' },
    { cle:'accueil_lead', label:'Texte sous le titre', type:'textarea' },
    { cle:'accueil_stat1_nombre', label:'Chiffre clé 1', type:'input' },
    { cle:'accueil_stat1_texte', label:'Texte chiffre clé 1', type:'input' },
    { cle:'accueil_stat2_nombre', label:'Chiffre clé 2', type:'input' },
    { cle:'accueil_stat2_texte', label:'Texte chiffre clé 2', type:'input' },
    { cle:'accueil_stat3_nombre', label:'Chiffre clé 3', type:'input' },
    { cle:'accueil_stat3_texte', label:'Texte chiffre clé 3', type:'input' },
    { cle:'accueil_citation', label:'Citation mise en avant', type:'textarea' },
  ]},
  { section:'Qui suis-je', champs:[
    { cle:'qsj_intro', label:'Paragraphes d\'introduction (parcours)', type:'textarea', grand:true },
    { cle:'qsj_vocation', label:'Section "Une vocation"', type:'textarea', grand:true },
    { cle:'qsj_perso', label:'Section "Et côté perso ?"', type:'textarea', grand:true },
    { cle:'qsj_citation', label:'Citation "Et côté perso"', type:'textarea' },
    { cle:'qsj_footer', label:'Ligne récapitulative en bas de la carte', type:'input' },
  ]},
  { section:'Accompagnement', champs:[
    { cle:'acc_service1_titre', label:'Titre service 1', type:'input' },
    { cle:'acc_service1_texte', label:'Texte service 1', type:'textarea' },
    { cle:'acc_service2_titre', label:'Titre service 2', type:'input' },
    { cle:'acc_service2_texte', label:'Texte service 2', type:'textarea' },
    { cle:'acc_service3_titre', label:'Titre service 3', type:'input' },
    { cle:'acc_service3_texte', label:'Texte service 3', type:'textarea' },
    { cle:'acc_pourqui', label:'Section "Pour qui ?"', type:'textarea', grand:true },
  ]},
  { section:'Contact', champs:[
    { cle:'contact_lead', label:'Texte sous le titre de la page Contact', type:'textarea' },
  ]},
  // V35 : affichés sur l'accueil seulement s'ils sont remplis
  { section:'Témoignages (accueil) : uniquement de vrais parents, avec leur accord écrit', champs:[
    { cle:'temoignage1_texte', label:'Témoignage 1', type:'textarea' },
    { cle:'temoignage1_auteur', label:'Auteur 1 (ex. « Sophie, maman de Lucas, 2e secondaire »)', type:'input' },
    { cle:'temoignage2_texte', label:'Témoignage 2', type:'textarea' },
    { cle:'temoignage2_auteur', label:'Auteur 2', type:'input' },
    { cle:'temoignage3_texte', label:'Témoignage 3', type:'textarea' },
    { cle:'temoignage3_auteur', label:'Auteur 3', type:'input' },
  ]},
  { section:'Avis Google : lien « Demander des avis » de la fiche Google Business (laisser vide tant que la fiche n\'est pas validée)', champs:[
    { cle:'lien_avis_google', label:'Lien pour laisser un avis Google (https://g.page/r/...)', type:'input' },
  ]},
  { section:'Tarifs (accueil) : laisser vide pour ne pas afficher la section', champs:[
    { cle:'tarifs_texte', label:'Tarifs (une ligne par formule)', type:'textarea', grand:true },
  ]},
];

async function chargerContenuSite(){
  const zone = document.getElementById('listeContenu');
  if(!zone) return;
  zone.innerHTML = '<p class="small-muted">Chargement...</p>';

  const snap = await db.collection('site_content').doc('global').get();
  const data = snap.exists ? snap.data() : {};

  let html = `<div id="alerteContenu" class="alert alert-error hidden"></div>
    <p class="small-muted mb-24">Laissez un champ vide pour garder le texte par défaut du site. Ce contenu est visible sur les pages publiques dès l'enregistrement.</p>`;

  CHAMPS_CONTENU.forEach(section => {
    html += `<details class="settings-block mt-24" open><summary>${section.section}</summary><div class="mt-24">`;
    section.champs.forEach(c => {
      const val = esc(data[c.cle]);
      if(c.type === 'input'){
        html += `<label>${c.label}</label><input id="sc_${c.cle}" value="${val}">`;
      }else{
        html += `<label>${c.label}</label><textarea id="sc_${c.cle}" rows="${c.grand ? 6 : 3}">${esc(data[c.cle])}</textarea>`;
      }
    });
    html += `</div></details>`;
  });

  html += `<div class="text-center mt-24"><button class="btn" onclick="enregistrerContenuSite()">Enregistrer le contenu</button></div>`;
  zone.innerHTML = html;
}

async function enregistrerContenuSite(){
  const donnees = {};
  CHAMPS_CONTENU.forEach(section => {
    section.champs.forEach(c => {
      const el = document.getElementById('sc_' + c.cle);
      if(el) donnees[c.cle] = el.value.trim();
    });
  });
  try{
    await db.collection('site_content').doc('global').set(donnees, { merge:true });
    afficherAlerte('alerteContenu', "Contenu enregistré.", 'ok');
    setTimeout(() => masquerAlerte('alerteContenu'), 3000);
  }catch(err){
    afficherAlerte('alerteContenu', traduireErreur(err));
  }
}

/* ---------------------- ONGLETS (navigation) ---------------------- */
function activerOnglet(nom){
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === nom));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + nom));
  if(nom === 'membres') chargerMembres();
  if(nom === 'planning') chargerPlanning();
  if(nom === 'compta') chargerCompta();
  if(nom === 'boutique') chargerBoutique();
  if(nom === 'blog') chargerBlog();
  if(nom === 'livres'){ chargerLivres(); }
  if(nom === 'convention' && typeof chargerConvention === 'function') chargerConvention();
  if(nom === 'contenu'){ chargerContenuSite(); if(typeof chargerTemoignagesRecus === 'function') chargerTemoignagesRecus(); }
  if(nom === 'motsdepasse' && typeof chargerVault === 'function') chargerVault();
  if(nom === 'donnees' && typeof chargerDonnees === 'function') chargerDonnees();
  if(nom === 'statistiques' && typeof chargerStats === 'function') chargerStats();
}

/* ---- Affichage GSM : chaque cellule reçoit le titre de sa colonne
   (data-label), utilisé par le CSS pour afficher les lignes en fiches ---- */
function etiqueterTableaux(racine){
  (racine || document).querySelectorAll('.table-wrap table').forEach(table => {
    const titres = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
    table.querySelectorAll('tbody tr').forEach(tr => {
      [...tr.children].forEach((td, i) => { if(!td.hasAttribute('data-label') && !td.hasAttribute('colspan')) td.setAttribute('data-label', titres[i] || ''); });
    });
  });
}
new MutationObserver(() => etiqueterTableaux()).observe(document.documentElement, { childList: true, subtree: true });

/* ---- Compta en 4 sous-onglets (V28) : P&L, Achats, Ventes, Livre des recettes.
   Le dernier sous-onglet ouvert est retenu pendant la session. ---- */
function activerSousOngletCompta(nom){
  document.querySelectorAll('#tab-compta .sous-onglet').forEach(b => {
    const actif = b.dataset.sous === nom;
    b.classList.toggle('active', actif);
    b.setAttribute('aria-selected', String(actif));
  });
  document.querySelectorAll('#tab-compta .sous-panneau').forEach(p => p.classList.toggle('active', p.id === 'compta-' + nom));
  try{ sessionStorage.setItem('comptaSousOnglet', nom); }catch(e){}
}
document.addEventListener('DOMContentLoaded', () => {
  let nom = null; try{ nom = sessionStorage.getItem('comptaSousOnglet'); }catch(e){}
  if(nom && document.getElementById('compta-' + nom)) activerSousOngletCompta(nom);
});
