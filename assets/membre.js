/* ===================================================================
   ESPACE MEMBRE — fiche parent, enfants, planning, boutique
   =================================================================== */

let membreUid = null;

async function initEspaceMembre(uid){
  membreUid = uid;
  await chargerFiche();
  await chargerEnfantsMembre();
  await chargerPlanningMembre();
  await chargerBoutiqueMembre();
}

async function chargerFiche(){
  const snap = await db.collection('membres').doc(membreUid).get();
  const m = (snap.exists && snap.data()) || {};   // V35 : pas de fiche (ex. compte démo) = page quand même utilisable
  document.getElementById('ficheNom').value = m.nom || '';
  document.getElementById('fichePrenom').value = m.prenom || '';
  document.getElementById('ficheEmail').value = m.email || '';
  document.getElementById('ficheTelephone').value = m.telephone || '';
}

async function enregistrerFiche(){
  const nom = document.getElementById('ficheNom').value.trim();
  const prenom = document.getElementById('fichePrenom').value.trim();
  const email = document.getElementById('ficheEmail').value.trim();
  const telephone = document.getElementById('ficheTelephone').value.trim();
  if(!nom || !prenom || !email){ afficherAlerte('alerteFiche', "Nom, prénom et email sont obligatoires."); return; }
  await db.collection('membres').doc(membreUid).update({ nom, prenom, email, telephone });
  afficherAlerte('alerteFiche', "Fiche mise à jour.", 'ok');
  setTimeout(() => masquerAlerte('alerteFiche'), 3000);
}

async function chargerEnfantsMembre(){
  const zone = document.getElementById('listeEnfantsMembre');
  const snap = await db.collection('enfants').where('membreId','==',membreUid).get();
  if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucun enfant enregistré pour le moment.</p>'; return; }
  let html = '';
  const ids = [];
  snap.forEach(doc => {
    const e = doc.data();
    ids.push(doc.id);
    html += `<div class="card mt-24">
      <h3 style="margin-bottom:2px;">${esc(e.prenom)} ${esc(e.nom)}</h3>
      <p class="small-muted">Né(e) le ${esc(e.dateNaissance || '—')} · ${esc(e.ecole || '—')} · ${esc(e.classe || '—')}</p>
      <div class="divider"></div>
      <strong>Journal de classe</strong>
      <p class="small-muted" style="margin-top:2px;">Le suivi de Céline, mis à jour au fil de l'accompagnement.</p>
      <div id="journalParent_${esc(doc.id)}" class="mt-24"><p class="small-muted">Chargement...</p></div>
    </div>`;
  });
  zone.innerHTML = html;
  ids.forEach(id => chargerJournalEnfant(id, 'journalParent_' + id));
}

function ouvrirModalAjoutEnfant(){
  ouvrirModal(`
    <h2>Ajouter un enfant</h2>
    <label>Nom <span class="req">*</span></label><input id="en_nom">
    <label>Prénom <span class="req">*</span></label><input id="en_prenom">
    <label>Date de naissance</label><input id="en_naissance" type="date">
    <label>École</label><input id="en_ecole">
    <label>Classe</label><input id="en_classe">
    <p class="note-obligatoire"><span class="req">*</span> Champs obligatoires</p>
    <div class="text-center mt-24">
      <button class="btn" onclick="creerEnfant()">Ajouter</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>
  `);
}

async function creerEnfant(){
  const nom = document.getElementById('en_nom').value.trim();
  const prenom = document.getElementById('en_prenom').value.trim();
  const dateNaissance = document.getElementById('en_naissance').value;
  const ecole = document.getElementById('en_ecole').value.trim();
  const classe = document.getElementById('en_classe').value.trim();
  if(!nom || !prenom){ alert("Merci de compléter au moins le nom et le prénom."); return; }
  await db.collection('enfants').add({ membreId: membreUid, nom, prenom, dateNaissance, ecole, classe, suivi: [] });
  fermerModal();
  chargerEnfantsMembre();
}

async function chargerPlanningMembre(){
  const zone = document.getElementById('listePlanningMembre');
  const snap = await db.collection('planning_disponibilites').orderBy('date','asc').get();
  if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucun créneau disponible pour le moment.</p>'; return; }

  let rows = '';
  for(const doc of snap.docs){
    const p = doc.data();
    const resaSnap = await db.collection('reservations').where('disponibiliteId','==',doc.id).where('statut','==','confirmee').get();
    const complet = resaSnap.size >= p.placesMax;
    const dejaReserve = resaSnap.docs.some(r => r.data().membreId === membreUid);
    rows += `<tr>
      <td>${esc(p.date)}</td><td>${esc(p.heureDebut)} - ${esc(p.heureFin)}</td><td>${resaSnap.size} / ${esc(p.placesMax)}</td>
      <td>${dejaReserve ? '<span class="pill pill-valide">Réservé</span>' :
          complet ? '<span class="pill pill-refuse">Complet</span>' :
          `<button class="btn btn-sm" onclick="reserverCreneau(${jsArg(doc.id)})">Réserver</button>`}
      </td></tr>`;
  }
  zone.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Horaire</th><th>Places</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

async function reserverCreneau(disponibiliteId){
  await db.collection('reservations').add({
    membreId: membreUid, disponibiliteId, statut: 'confirmee',
    dateReservation: firebase.firestore.FieldValue.serverTimestamp()
  });
  chargerPlanningMembre();
}

/* V64 : boutique. Commande dans une fenêtre (plus de prompt/alert) :
   quantité, remise en main propre à Huy (gratuite) ou envoi bpost (frais
   d'un colis officiel bpost, une fois par commande), total affiché.
   RGPD : l'adresse n'est demandée que pour un envoi et n'est gardée que
   dans la commande (utile pour l'expédition). */
const FRAIS_BPOST = 12.50;
const euros = n => Number(n).toLocaleString('fr-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
let PRODUITS_MEMBRE = {};

async function chargerBoutiqueMembre(){
  const zone = document.getElementById('listeBoutiqueMembre');
  const snap = await db.collection('boutique_produits').get();
  if(snap.empty){ zone.innerHTML = '<p class="small-muted">Aucun produit disponible pour le moment.</p>'; return; }
  PRODUITS_MEMBRE = {};
  let html = '<div class="grid-3">';
  snap.forEach(doc => {
    const p = doc.data();
    PRODUITS_MEMBRE[doc.id] = p;
    html += `<div class="card">
      <h3>${esc(p.nom)}</h3>
      <p>${esc(p.description)}</p>
      <p><strong>${esc(euros(p.prix))} TVAC</strong> — ${p.type === 'precommande' ? 'Précommande' : (p.stock != null && p.stock <= 0 ? 'En recommande' : 'Disponible')}</p>
      ${p.stock != null && p.stock <= 0 ? '<p class="small-muted">De nouveaux exemplaires sont commandés. Vous pouvez déjà commander : Céline vous prévient dès leur arrivée.</p>' : ''}
      <p class="small-muted">Remise en main propre à Huy, ou envoi par bpost (${esc(euros(FRAIS_BPOST))} de frais d'envoi).</p>
      <button class="btn btn-sm" onclick="commanderProduit(${jsArg(doc.id)})">Commander</button>
    </div>`;
  });
  html += '</div>';
  zone.innerHTML = html;
}

function commanderProduit(produitId){
  const p = PRODUITS_MEMBRE[produitId];
  if(!p) return;
  ouvrirModal(`
    <h2>Commander : ${esc(p.nom)}</h2>
    <div id="alerteCommande" class="alert alert-error hidden"></div>
    <label for="cmd_qte">Quantité</label><input id="cmd_qte" type="number" min="1" max="20" value="1">
    <fieldset class="cmd-remise"><legend>Comment recevoir votre commande ?</legend>
      <label class="cmd-choix"><input type="radio" name="cmd_remise" value="main" checked> Remise en main propre à Huy (gratuit)</label>
      <label class="cmd-choix"><input type="radio" name="cmd_remise" value="bpost"> Envoi par bpost (+ ${esc(euros(FRAIS_BPOST))} de frais d'envoi)</label>
    </fieldset>
    <div id="cmd_adresse" class="hidden">
      <label for="cmd_rue">Rue et numéro</label><input id="cmd_rue" maxlength="120" autocomplete="street-address">
      <label for="cmd_cp">Code postal</label><input id="cmd_cp" maxlength="10" inputmode="numeric" autocomplete="postal-code">
      <label for="cmd_ville">Localité</label><input id="cmd_ville" maxlength="80" autocomplete="address-level2">
      <p class="field-hint">L'adresse sert uniquement à l'envoi de cette commande.</p>
    </div>
    <p class="cmd-total">Total : <strong id="cmd_total"></strong></p>
    <div class="text-center mt-24">
      <button class="btn" id="cmd_envoyer">Envoyer la commande</button>
      <button class="btn btn-outline" onclick="fermerModal()">Annuler</button>
    </div>`);
  const calc = () => {
    const q = Math.max(1, Math.min(20, parseInt(document.getElementById('cmd_qte').value || '1', 10) || 1));
    const envoi = document.querySelector('input[name=cmd_remise]:checked').value === 'bpost';
    document.getElementById('cmd_adresse').classList.toggle('hidden', !envoi);
    const total = q * Number(p.prix) + (envoi ? FRAIS_BPOST : 0);
    document.getElementById('cmd_total').textContent = euros(total) + (envoi ? ` (dont ${euros(FRAIS_BPOST)} d'envoi)` : '');
    return { q, envoi, total };
  };
  document.getElementById('cmd_qte').addEventListener('input', calc);
  document.querySelectorAll('input[name=cmd_remise]').forEach(r => r.addEventListener('change', calc));
  calc();
  document.getElementById('cmd_envoyer').addEventListener('click', async () => {
    const { q, envoi, total } = calc();
    const adresse = envoi ? {
      rue: document.getElementById('cmd_rue').value.trim(),
      codePostal: document.getElementById('cmd_cp').value.trim(),
      localite: document.getElementById('cmd_ville').value.trim()
    } : null;
    if(envoi && (!adresse.rue || !/^\d{4}$/.test(adresse.codePostal) || !adresse.localite)){
      afficherAlerte('alerteCommande', "Pour un envoi, merci de compléter l'adresse (code postal belge à 4 chiffres).");
      return;
    }
    const bouton = document.getElementById('cmd_envoyer'); bouton.disabled = true;
    try{
      const m = (await db.collection('membres').doc(membreUid).get()).data() || {};
      const commande = {
        membreId: membreUid, membreNom: ((m.prenom || '') + ' ' + (m.nom || '')).trim(),
        produitId, produitNom: p.nom, quantite: q, prixUnitaire: Number(p.prix),
        modeRemise: envoi ? 'bpost' : 'main', fraisEnvoi: envoi ? FRAIS_BPOST : 0,
        total: Math.round(total * 100) / 100, statut: 'en_attente',
        date: new Date().toLocaleDateString('fr-BE')
      };
      if(envoi) commande.adresseLivraison = adresse;
      await db.collection('commandes').add(commande);
      document.querySelector('#modalOverlay .modal').innerHTML = `<h2>Commande envoyée</h2>
        <p>Merci ! Céline reviendra vers vous pour confirmer la commande et le paiement (${esc(euros(commande.total))}).</p>
        <div class="text-center mt-24"><button class="btn" onclick="fermerModal()">Fermer</button></div>`;
    }catch(err){
      bouton.disabled = false;
      afficherAlerte('alerteCommande', "La commande n'a pas pu être envoyée. Réessayez dans un instant.");
    }
  });
}
