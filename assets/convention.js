/* ===================================================================
   CONVENTION D'UTILISATION DU SITE — V33 (délai de lecture : V79)
   Repris du site des Cabots (V10-004).
   - Le Super Admin (HeleneL) publie une version : texte + empreinte SHA-256.
     Une version publiée est définitive (ni modification ni suppression).
   - L'Admin (Celine) doit la signer : à sa connexion, une fenêtre bloque
     l'espace admin tant que la dernière version n'est pas signée.
   - Signature : nom, qualité, date imposée par le serveur, empreinte
     contrôlée par les règles Firestore. Définitive.
   - L'Admin voit seulement « signée ». Le détail (date, nom, historique)
     n'est affiché qu'au Super Admin.
   Le texte est stocké dans Firestore, jamais dans ce dépôt (public).
   V79 : délai de lecture de 15 jours. Pendant 15 jours après la
   publication, un bandeau avec décompte invite l'Admin à lire et signer,
   sans bloquer le site. Après 15 jours, la fenêtre de signature devient
   bloquante (article 12 de la convention).
   =================================================================== */

const CONVENTION_DELAI_JOURS = 15;
let conventionMinuteur = null;

/* Date limite de signature = date de publication + 15 jours. */
function limiteSignatureConvention(c){
  const d = c && c.datePublication && c.datePublication.toDate ? c.datePublication.toDate() : null;
  return d ? new Date(d.getTime() + CONVENTION_DELAI_JOURS * 86400000) : null;
}

/* Texte du décompte : jours restants, ou heures le dernier jour. */
function texteDecompteConvention(limite){
  const reste = limite.getTime() - Date.now();
  if(reste <= 0) return null;
  const jours = Math.ceil(reste / 86400000);
  if(reste < 86400000){
    const h = Math.max(1, Math.ceil(reste / 3600000));
    return h + (h > 1 ? ' heures' : ' heure');
  }
  return jours + (jours > 1 ? ' jours' : ' jour');
}

function dateCourteConvention(d){
  return d.toLocaleDateString('fr-BE', { day:'numeric', month:'long', year:'numeric' });
}

/* Bandeau non bloquant pendant le délai de lecture. */
function afficherBandeauConvention(limite){
  let b = document.getElementById('bandeauConvention');
  if(!b){
    b = document.createElement('div');
    b.id = 'bandeauConvention';
    b.className = 'bandeau-convention';
    const zone = document.querySelector('main') || document.body;
    zone.insertBefore(b, zone.firstChild);
  }
  const maj = () => {
    const reste = texteDecompteConvention(limite);
    if(!reste){
      clearInterval(conventionMinuteur);
      b.remove();
      ouvrirSignatureConvention(true);
      return;
    }
    b.innerHTML = '<p><strong>Nouvelle convention d\'utilisation (version ' + esc(conventionCourante.numero) + ') : il vous reste <span class="decompte-convention">' + esc(reste) + '</span> pour la lire et la signer</strong> (jusqu\'au ' + esc(dateCourteConvention(limite)) + ').</p>'
      + '<p>Vous continuez à utiliser le site normalement. Lisez-la à votre rythme dans l\'onglet « Convention » ; vous pouvez aussi l\'imprimer ou l\'enregistrer en PDF avec le bouton « Imprimer ».</p>'
      + '<div class="conv-actions"><button class="btn btn-outline" type="button" id="bandeauConvLire">Lire la convention</button>'
      + '<button class="btn" type="button" id="bandeauConvSigner">Signer</button></div>';
    document.getElementById('bandeauConvLire').addEventListener('click', () => { if(typeof activerOnglet === 'function') activerOnglet('convention'); });
    document.getElementById('bandeauConvSigner').addEventListener('click', () => ouvrirSignatureConvention(false));
  };
  maj();
  clearInterval(conventionMinuteur);
  conventionMinuteur = setInterval(maj, 60000);
}

let conventionEstSuper = false;
let conventionCourante = null;   // dernière version publiée
let acceptationCourante = null;  // signature de cette version (ou null)

async function empreinteSha256(texte){
  const octets = new TextEncoder().encode(texte);
  const hash = await crypto.subtle.digest('SHA-256', octets);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/* Mise en forme minimale et sûre : tout est échappé, puis "## titre",
   "- puce" et "**gras**" sont transformés. */
function conventionEnHtml(texte){
  const lignes = String(texte || '').split('\n');
  let html = '', dansListe = false;
  const gras = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  for(const brute of lignes){
    const l = brute.trimEnd();
    if(/^- /.test(l)){
      if(!dansListe){ html += '<ul>'; dansListe = true; }
      html += '<li>' + gras(l.slice(2)) + '</li>';
      continue;
    }
    if(dansListe){ html += '</ul>'; dansListe = false; }
    if(/^#{1,3} /.test(l)) html += '<h3>' + gras(l.replace(/^#{1,3} /, '')) + '</h3>';
    else if(l.trim()) html += '<p>' + gras(l) + '</p>';
  }
  if(dansListe) html += '</ul>';
  return html;
}

function dateConvention(ts){
  const d = ts && ts.toDate ? ts.toDate() : (ts ? new Date(ts) : null);
  return d ? d.toLocaleString('fr-BE', { day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '—';
}

async function chargerVersionsConvention(){
  const snap = await db.collection('contrat_versions').get();
  const versions = [];
  snap.forEach(d => versions.push(Object.assign({ id: d.id }, d.data())));
  versions.sort((a, b) => (b.numero || 0) - (a.numero || 0));
  return versions;
}

async function chargerAcceptationsConvention(){
  const snap = await db.collection('contrat_acceptations').get();
  const acc = {};
  snap.forEach(d => { acc[d.id] = d.data(); });
  return acc;
}

async function chargerConvention(){
  const zoneTexte = document.getElementById('conventionTexte');
  const zoneStatut = document.getElementById('conventionStatut');
  if(!zoneTexte) return;
  try{
    const [versions, acceptations] = await Promise.all([chargerVersionsConvention(), chargerAcceptationsConvention()]);
    conventionCourante = versions[0] || null;
    acceptationCourante = conventionCourante ? (acceptations[conventionCourante.id] || null) : null;

    if(!conventionCourante){
      zoneTexte.innerHTML = '<p class="small-muted">Aucune convention publiée pour l\'instant.</p>';
      zoneStatut.innerHTML = '';
    } else {
      zoneTexte.innerHTML = conventionEnHtml(conventionCourante.texte);
      zoneStatut.innerHTML = acceptationCourante
        ? (conventionEstSuper
          ? '<span class="badge-conv ok">Version ' + esc(conventionCourante.numero) + ' signée le ' + esc(dateConvention(acceptationCourante.dateAcceptation)) + ' par ' + esc(acceptationCourante.nomRepresentant) + '</span>'
          : '<span class="badge-conv ok">Convention signée (version ' + esc(conventionCourante.numero) + ')</span>')
        : (conventionEstSuper
          ? '<span class="badge-conv attente">Version ' + esc(conventionCourante.numero) + ' publiée le ' + esc(dateConvention(conventionCourante.datePublication)) + ' — en attente de signature</span>'
          : '<span class="badge-conv attente">Version ' + esc(conventionCourante.numero) + ' — à signer'
            + (function(){ const l = limiteSignatureConvention(conventionCourante); const r = l && texteDecompteConvention(l); return r ? ' (il reste ' + esc(r) + ', jusqu\'au ' + esc(dateCourteConvention(l)) + ')' : ''; })()
            + '</span>');
    }
    const btnSigner = document.getElementById('btnSignerConvention');
    if(btnSigner) btnSigner.classList.toggle('hidden', conventionEstSuper || !conventionCourante || !!acceptationCourante);

    // Partie Super Admin : rédaction d'une nouvelle version + historique.
    const edition = document.getElementById('conventionEdition');
    if(conventionEstSuper && edition){
      edition.classList.remove('hidden');
      const editeur = document.getElementById('conventionEditeur');
      if(!editeur.dataset.rempli){
        editeur.value = conventionCourante ? conventionCourante.texte : '';
        editeur.dataset.rempli = '1';
      }
      document.getElementById('conventionHistorique').innerHTML = versions.length === 0
        ? '<p class="small-muted">Aucune version.</p>'
        : versions.map(v => {
          const a = acceptations[v.id];
          return '<div class="conv-histo"><strong>Version ' + esc(v.numero) + '</strong> — publiée le ' + esc(dateConvention(v.datePublication))
            + '<br>' + (a ? 'Signée le ' + esc(dateConvention(a.dateAcceptation)) + ' par ' + esc(a.nomRepresentant) + ' (' + esc(a.qualite || '') + ')' : 'Pas encore signée')
            + '<br><code>' + esc(v.empreinte || '') + '</code></div>';
        }).join('');
    }
  }catch(err){
    console.error('Erreur chargement convention :', err);
    zoneTexte.innerHTML = '<div class="alert alert-error">Lecture de la convention impossible (' + esc(err.code || err.message || '') + ').</div>';
  }
}

async function publierConvention(){
  if(!conventionEstSuper) return;
  const statut = document.getElementById('conventionEditionStatut');
  const texte = document.getElementById('conventionEditeur').value.trim();
  if(texte.length < 50){ statut.textContent = 'Le texte est trop court.'; return; }
  const versions = await chargerVersionsConvention();
  const numero = (versions[0] && versions[0].numero || 0) + 1;
  if(versions[0] && versions[0].texte === texte){ statut.textContent = 'Le texte est identique à la version en vigueur : rien à publier.'; return; }
  // V85 : confirmation dans la page (pas de fenêtre du navigateur) : un 2e clic dans les 30 secondes publie.
  const btn = document.getElementById('btnPublierConvention');
  if(btn.dataset.confirmation !== String(numero)){
    btn.dataset.confirmation = String(numero);
    btn.textContent = 'Confirmer la publication de la version ' + numero;
    statut.textContent = 'La version ' + numero + ' sera définitive. Céline aura 15 jours pour la signer. Cliquez à nouveau pour confirmer.';
    setTimeout(() => { if(btn.dataset.confirmation === String(numero)){ delete btn.dataset.confirmation; btn.textContent = 'Publier comme nouvelle version'; statut.textContent = ''; } }, 30000);
    return;
  }
  delete btn.dataset.confirmation;
  btn.textContent = 'Publier comme nouvelle version';
  btn.disabled = true;
  try{
    const empreinte = await empreinteSha256(texte);
    await db.collection('contrat_versions').doc('v' + numero).set({
      numero, texte, empreinte, datePublication: firebase.firestore.FieldValue.serverTimestamp()
    });
    statut.textContent = 'Version ' + numero + ' publiée.';
    await chargerConvention();
  }catch(err){
    statut.textContent = 'Publication impossible : ' + traduireErreur(err);
  }
  btn.disabled = false;
}

function imprimerConvention(){
  if(!conventionCourante) return;
  const signature = acceptationCourante
    ? '<p><strong>Acceptée électroniquement</strong>' + (conventionEstSuper ? ' le ' + esc(dateConvention(acceptationCourante.dateAcceptation)) : '')
      + ' par ' + esc(acceptationCourante.nomRepresentant) + ', ' + esc(acceptationCourante.qualite || '') + '.</p>'
    : '<p><strong>Pas encore signée.</strong></p>';
  const fenetre = window.open('', '_blank');
  if(!fenetre){ alert('Autorise les fenêtres pop-up pour imprimer la convention.'); return; }
  fenetre.document.write('<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Convention d\'utilisation — version ' + esc(conventionCourante.numero) + '</title>'
    + '<style>body{font-family:Georgia,serif;max-width:720px;margin:32px auto;line-height:1.55;color:#3E362C;padding:0 16px}h3{margin:20px 0 6px}footer{margin-top:28px;border-top:1px solid #ccc;padding-top:12px;font-size:0.85rem}code{font-size:0.75rem;word-break:break-all}</style>'
    + '</head><body>' + conventionEnHtml(conventionCourante.texte)
    + '<footer>' + signature + '<p>Version ' + esc(conventionCourante.numero) + '.<br>Empreinte SHA-256 du texte : <code>' + esc(conventionCourante.empreinte || '') + '</code></p></footer>'
    + '</body></html>');
  fenetre.document.close();
  fenetre.focus();
  fenetre.print();
}

/* Fenêtre de signature. "bloquante" = à la connexion : impossible d'utiliser
   l'admin sans signer (seule autre issue : se déconnecter). */
function ouvrirSignatureConvention(bloquante){
  if(!conventionCourante || conventionEstSuper) return;
  const ancien = document.getElementById('overlayConvention');
  if(ancien) ancien.remove();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'overlayConvention';
  overlay.innerHTML = '<div class="modal modal-convention">'
    + '<h2>Convention d\'utilisation du site — version ' + esc(conventionCourante.numero) + '</h2>'
    + (bloquante
      ? '<p class="small-muted">Le délai de lecture de ' + CONVENTION_DELAI_JOURS + ' jours est écoulé. Merci de lire la convention ci-dessous et de la signer pour continuer à utiliser l\'administration du site. Une copie de vos données reste disponible sur simple demande.</p>'
      : '<p class="small-muted">Prenez le temps de lire la convention. Vous pouvez fermer cette fenêtre et la signer plus tard, avant la fin du délai.</p>')
    + '<div class="convention-texte">' + conventionEnHtml(conventionCourante.texte) + '</div>'
    + '<label>Nom et prénom</label><input id="cv-nom" maxlength="120" autocomplete="name">'
    + '<label>Qualité</label><input id="cv-qualite" maxlength="120" value="Coach scolaire, titulaire du site">'
    + '<label class="conv-accord"><input type="checkbox" id="cv-accord"> <span>J\'ai lu la convention et je l\'accepte.</span></label>'
    + '<div class="conv-actions">'
    + (bloquante ? '<button class="btn btn-outline" type="button" id="cv-deconnexion">Me déconnecter</button>' : '<button class="btn btn-outline" type="button" id="cv-fermer">Plus tard</button>')
    + '<button class="btn" type="button" id="cv-signer">Valider et signer</button></div>'
    + '<p id="cv-statut" class="small-muted"></p></div>';
  document.body.appendChild(overlay);
  const btnDeco = document.getElementById('cv-deconnexion');
  if(btnDeco) btnDeco.addEventListener('click', deconnecter);
  const btnFermer = document.getElementById('cv-fermer');
  if(btnFermer) btnFermer.addEventListener('click', () => overlay.remove());
  document.getElementById('cv-signer').addEventListener('click', async () => {
    const statut = document.getElementById('cv-statut');
    const nom = document.getElementById('cv-nom').value.trim();
    const qualite = document.getElementById('cv-qualite').value.trim();
    if(nom.length < 2){ statut.textContent = 'Merci d\'indiquer votre nom et prénom.'; return; }
    if(!document.getElementById('cv-accord').checked){ statut.textContent = 'Merci de cocher la case d\'acceptation.'; return; }
    const btn = document.getElementById('cv-signer');
    btn.disabled = true;
    statut.textContent = 'Signature en cours...';
    try{
      // Empreinte recalculée sur le texte affiché : doit être identique à
      // celle de la version (contrôlé aussi par les règles Firestore).
      const empreinte = await empreinteSha256(conventionCourante.texte);
      if(empreinte !== conventionCourante.empreinte) throw new Error('le texte affiché ne correspond pas à la version publiée');
      await db.collection('contrat_acceptations').doc(conventionCourante.id).set({
        versionId: conventionCourante.id,
        numero: conventionCourante.numero,
        empreinte,
        nomRepresentant: nom,
        qualite,
        uid: auth.currentUser.uid,
        navigateur: (navigator.userAgent || '').slice(0, 400),
        dateAcceptation: firebase.firestore.FieldValue.serverTimestamp()
      });
      statut.textContent = 'Merci, la convention est signée.';
      clearInterval(conventionMinuteur);
      const bandeau = document.getElementById('bandeauConvention');
      if(bandeau) bandeau.remove();
      setTimeout(() => { overlay.remove(); chargerConvention(); }, 1200);
    }catch(err){
      btn.disabled = false;
      statut.textContent = 'La signature n\'a pas pu être enregistrée : ' + (err.code ? traduireErreur(err) : (err.message || err));
    }
  });
}

/* Appelée par admin.html / super.html une fois le rôle connu.
   À la connexion de l'Admin (jamais du Super Admin) : si la dernière
   version publiée n'est pas signée, fenêtre de signature bloquante. */
async function initConvention(role){
  conventionEstSuper = role === 'superadmin';
  const btnSigner = document.getElementById('btnSignerConvention');
  if(btnSigner) btnSigner.addEventListener('click', () => ouvrirSignatureConvention(false));
  const btnImprimer = document.getElementById('btnImprimerConvention');
  if(btnImprimer) btnImprimer.addEventListener('click', imprimerConvention);
  const btnPublier = document.getElementById('btnPublierConvention');
  if(btnPublier) btnPublier.addEventListener('click', publierConvention);
  try{
    await chargerConvention();
    if(!conventionEstSuper && conventionCourante && !acceptationCourante){
      const limite = limiteSignatureConvention(conventionCourante);
      if(limite && texteDecompteConvention(limite)) afficherBandeauConvention(limite);
      else ouvrirSignatureConvention(true);
    }
  }catch(err){
    console.error('Vérification de la convention impossible :', err);
  }
}
