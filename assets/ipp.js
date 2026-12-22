/* ===================================================================
   DOSSIER ANNUEL IPP — PARTIE 2 (V37)
   Profession libérale (coach scolaire) : cadre XIV et cadre XVIII
   « Profits des professions libérales ».
   Codes repris du document préparatoire officiel du SPF Finances,
   exercice d'imposition 2026 (revenus 2025). Les codes peuvent changer
   d'une année à l'autre : à vérifier sur le document de l'année déclarée.
   Colonne de gauche (1xxx) : déclarant seul ou le plus âgé des deux ;
   colonne de droite (2xxx) : le plus jeune (déclaration commune).
   =================================================================== */

const IPP_EXERCICE_REFERENCE = 'exercice d\'imposition 2026 (revenus 2025)';
const IPP_PROFESSION = 'Coach scolaire (cours particuliers)';
const IPP_NUMERO_ENTREPRISE = '0797.006.834';
const IPP_CASES = {
  recettes:     { rubrique: 'XVIII.1',   libelle: 'Recettes provenant de l\'exercice de la profession', gauche: '1650-96', droite: '2650-66' },
  cotisations:  { rubrique: 'XVIII.9',   libelle: 'Cotisations sociales',                               gauche: '1656-90', droite: '2656-60' },
  frais:        { rubrique: 'XVIII.10.c', libelle: 'Autres frais professionnels (dont amortissements)', gauche: '1657-89', droite: '2657-59' },
  complementaire:{ rubrique: 'XVIII.14',  libelle: 'Total des revenus recueillis comme indépendant en activité complémentaire', gauche: '1668-78', droite: '2668-48' }
};
// Catégories d'achats comptées comme cotisations sociales (case 1656-90)
const IPP_REGEX_COTISATIONS = /cotisation|inasti|caisse.*social|social.*caisse/i;

function arrondi2(n){ return Math.round((Number(n) || 0) * 100) / 100; }

async function calculerIPP(annee){
  const [achatsSnap, ventesSnap, recettesSnap] = await Promise.all([
    db.collection('compta_achats').get(),
    db.collection('compta_ventes').get(),
    db.collection('compta_recettes').get()
  ]);
  const recettes = recettesSnap.docs.map(d => d.data()).filter(r => r.statut !== 'annulee' && anneeDe(r.date) === annee)
    .sort((a, b) => String(a.numero || '').localeCompare(String(b.numero || '')));
  const totalRecettes = arrondi2(recettes.reduce((t, r) => t + (Number(r.montant) || 0), 0));
  const totalVentes = arrondi2(ventesSnap.docs.map(d => d.data()).filter(v => anneeDe(v.date) === annee).reduce((t, v) => t + (Number(v.montant) || 0), 0));

  const frais = [], amortissements = [];
  let cotisations = 0, autresFrais = 0, sansCategorie = 0;
  achatsSnap.docs.map(d => d.data()).sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(a => {
    const charge = chargeDeLAnnee(a, annee);
    if(!charge) return;
    const estCotisation = IPP_REGEX_COTISATIONS.test(a.categorie || '');
    const caseIpp = estCotisation ? IPP_CASES.cotisations.gauche : IPP_CASES.frais.gauche;
    if(estCotisation) cotisations += charge; else autresFrais += charge;
    if(!a.categorie) sansCategorie++;
    frais.push({
      'N° achat': a.numeroAchat || '', 'Date': a.date || '', 'Fournisseur': a.fournisseur || '', 'Catégorie': a.categorie || 'Sans catégorie',
      'Montant TVAC': Number(a.montantTVAC) || 0, 'Déductible (%)': a.deductibilite ?? 100,
      'Amortissable': a.amortissable ? 'oui' : 'non', 'Charge déductible de l\'année': arrondi2(charge), 'Case IPP': caseIpp
    });
    if(a.amortissable){
      const p = partDeductible(a); const debut = anneeDe(a.date);
      amortissements.push({
        'N° achat': a.numeroAchat || '', 'Date d\'achat': a.date || '', 'Bien': a.fournisseur || '', 'Catégorie': a.categorie || '',
        'Valeur TVAC': Number(a.montantTVAC) || 0, 'Durée (ans)': p.duree, 'Déductible (%)': a.deductibilite ?? 100,
        'Annuité déductible': p.parAn, 'Année': `${annee - debut + 1} sur ${p.duree}`, 'Dernière année': debut + p.duree - 1
      });
    }
  });
  cotisations = arrondi2(cotisations); autresFrais = arrondi2(autresFrais);
  return { annee, recettes, totalRecettes, totalVentes, frais, amortissements, cotisations, autresFrais, sansCategorie,
           resultat: arrondi2(totalRecettes - cotisations - autresFrais) };
}

function ligneCaseIPP(c, montant, note){
  return `<tr><td>${esc(c.rubrique)}</td><td>${esc(c.libelle)}${note ? `<br><span class="small-muted">${esc(note)}</span>` : ''}</td>
    <td><strong>${esc(c.gauche)}</strong><br><span class="small-muted">ou ${esc(c.droite)}</span></td><td class="text-right"><strong>${esc(formatMontant(montant))}</strong></td></tr>`;
}

async function afficherIPP(){
  const zone = document.getElementById('resultatIPP');
  if(!zone) return;
  const select = document.getElementById('pl_annee');
  const annee = parseInt((select ? select.value : '') || new Date().getFullYear(), 10);
  zone.innerHTML = '<p class="small-muted">Calcul...</p>';
  const d = await calculerIPP(annee);
  const alertes = [];
  if(Math.abs(d.totalRecettes - d.totalVentes) >= 0.01)
    alertes.push(`Le livre des recettes (${formatMontant(d.totalRecettes)}) ne correspond pas aux ventes (${formatMontant(d.totalVentes)}). En profession libérale, on déclare ce qui a été encaissé : c'est le livre des recettes qui compte. Vérifiez qu'aucune recette n'a été oubliée.`);
  if(d.sansCategorie) alertes.push(`${d.sansCategorie} achat(s) sans catégorie : déduits à 100 %, à vérifier.`);
  zone.innerHTML = `
    <h3 class="mt-24">Déclaration IPP ${annee + 1} (revenus ${annee}) : partie 2</h3>
    <p class="small-muted">Cadre XIV : profession « ${esc(IPP_PROFESSION)} », numéro d'entreprise ${esc(IPP_NUMERO_ENTREPRISE)}.</p>
    ${alertes.map(a => `<div class="alert alert-error">${esc(a)}</div>`).join('')}
    <div class="table-wrap"><table><thead><tr><th>Rubrique</th><th>Libellé</th><th>Case</th><th class="text-right">Montant</th></tr></thead><tbody>
      ${ligneCaseIPP(IPP_CASES.recettes, d.totalRecettes, 'Total du livre des recettes (encaissements de l\'année, hors recettes annulées)')}
      ${ligneCaseIPP(IPP_CASES.cotisations, d.cotisations, 'Achats des catégories « cotisations sociales »')}
      ${ligneCaseIPP(IPP_CASES.frais, d.autresFrais, 'Charges déductibles de l\'année, annuités d\'amortissement comprises. Ne pas remplir si vous choisissez le forfait légal.')}
      ${ligneCaseIPP(IPP_CASES.complementaire, d.totalRecettes, 'Uniquement si l\'activité est exercée à titre complémentaire')}
      <tr><td></td><td><strong>Résultat indicatif</strong> (recettes moins cotisations et frais)</td><td></td><td class="text-right"><strong>${esc(formatMontant(d.resultat))}</strong></td></tr>
    </tbody></table></div>
    <p class="small-muted">Case de gauche (1xxx) : déclaration seule, ou la plus âgée des deux personnes en déclaration commune. Case de droite (2xxx) : la plus jeune. Codes repris du document préparatoire du SPF Finances, ${esc(IPP_EXERCICE_REFERENCE)} : vérifiez-les sur le document de l'année déclarée.</p>
    <div class="cta-group"><button class="btn btn-sm" onclick="telechargerDossierIPP(${annee})">Télécharger le dossier IPP ${annee} (Excel)</button></div>`;
}

async function telechargerDossierIPP(annee){
  await chargerXlsx();
  const d = await calculerIPP(annee);
  const cases = [
    { 'Cadre / rubrique': 'XIV', 'Libellé': 'Profession exercée', 'Case (gauche)': '', 'Case (droite)': '', 'Montant': IPP_PROFESSION },
    { 'Cadre / rubrique': 'XIV', 'Libellé': 'Numéro d\'entreprise', 'Case (gauche)': '', 'Case (droite)': '', 'Montant': IPP_NUMERO_ENTREPRISE },
    ...[['recettes', d.totalRecettes], ['cotisations', d.cotisations], ['frais', d.autresFrais], ['complementaire', d.totalRecettes]].map(([k, m]) => ({
      'Cadre / rubrique': IPP_CASES[k].rubrique, 'Libellé': IPP_CASES[k].libelle + (k === 'complementaire' ? ' (seulement si activité complémentaire)' : ''),
      'Case (gauche)': IPP_CASES[k].gauche, 'Case (droite)': IPP_CASES[k].droite, 'Montant': m })),
    { 'Cadre / rubrique': '', 'Libellé': 'Résultat indicatif', 'Case (gauche)': '', 'Case (droite)': '', 'Montant': d.resultat },
    { 'Cadre / rubrique': '', 'Libellé': 'Contrôle : total des ventes de l\'année', 'Case (gauche)': '', 'Case (droite)': '', 'Montant': d.totalVentes },
    { 'Cadre / rubrique': '', 'Libellé': `Codes : document préparatoire SPF Finances, ${IPP_EXERCICE_REFERENCE}. À vérifier sur le document de l'année déclarée. Case de gauche : déclarant seul ou le plus âgé ; droite : le plus jeune.`, 'Case (gauche)': '', 'Case (droite)': '', 'Montant': '' }
  ];
  const recettes = d.recettes.map(r => ({ 'N°': r.numero || '', 'Date': r.date || '', 'Client': r.client || '', 'Prestation': r.description || '',
    'Pièce': r.refPiece || '', 'Paiement': r.modePaiement || '', 'Montant': Number(r.montant) || 0 }));
  recettes.push({ 'N°': 'TOTAL', 'Montant': d.totalRecettes });
  d.frais.push({ 'N° achat': 'TOTAL', "Charge déductible de l'année": arrondi2(d.cotisations + d.autresFrais) });
  const vide = [{ info: 'aucune donnée pour cette année' }];
  const classeur = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(classeur, XLSX.utils.json_to_sheet(cases), 'IPP partie 2');
  XLSX.utils.book_append_sheet(classeur, XLSX.utils.json_to_sheet(recettes.length > 1 ? recettes : vide), 'Livre des recettes');
  XLSX.utils.book_append_sheet(classeur, XLSX.utils.json_to_sheet(d.frais.length > 1 ? d.frais : vide), 'Frais');
  XLSX.utils.book_append_sheet(classeur, XLSX.utils.json_to_sheet(d.amortissements.length ? d.amortissements : vide), 'Amortissements');
  XLSX.writeFile(classeur, `dossier-IPP-${annee}_celinelaruelle.xlsx`);
}
