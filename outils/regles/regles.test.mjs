// V77 — Tests automatiques des règles Firestore (émulateur, aucune vraie donnée).
// Lancés par GitHub Actions à chaque publication : un test raté = croix rouge.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, deleteDoc, serverTimestamp } from 'firebase/firestore';

process.on('unhandledRejection', (e) => { console.log('::error::Erreur ' + String(e && e.message || e).slice(0, 300)); process.exit(1); });
const env = await initializeTestEnvironment({ projectId: 'demo-celine', firestore: { rules: readFileSync('../../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
const ADR = 'super.test@example.com';
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await setDoc(doc(db, 'users/super'), { username: 'HeleneL', role: 'superadmin' });
  await setDoc(doc(db, 'users/admin'), { username: 'Celine', role: 'admin' });
  await setDoc(doc(db, 'users/membre'), { username: 'parent1', role: 'membre' });
  await setDoc(doc(db, 'users/demo'), { username: 'Hexelya', role: 'membre' });
  await setDoc(doc(db, 'passwords_vault/membre'), { motdepasse: 'secret12' });
  await setDoc(doc(db, 'acces_google/' + ADR), { actif: true });
});
const pwd = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).firestore();
const goo = (uid, email) => env.authenticatedContext(uid, { email, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0, ko = 0;
async function t(nom, p) { try { await p; ok++; console.log('OK  ', nom); } catch (e) { ko++; console.log('::error::ÉCHEC ' + nom + ' - ' + String(e.message).slice(0, 200)); } }

await t('visiteur : coffre refusé', assertFails(getDoc(doc(anon, 'passwords_vault/membre'))));
await t('admin : coffre refusé', assertFails(getDoc(doc(pwd('admin'), 'passwords_vault/membre'))));
await t('membre : coffre refusé', assertFails(getDoc(doc(pwd('membre'), 'passwords_vault/membre'))));
await t('super admin : coffre lisible', assertSucceeds(getDoc(doc(pwd('super'), 'passwords_vault/membre'))));
await t('admin : compte démo Hexelya non modifiable', assertFails(updateDoc(doc(pwd('admin'), 'users/demo'), { role: 'membre', username: 'Hexelya2' })));
await t('admin : ne crée pas de super admin', assertFails(setDoc(doc(pwd('admin'), 'users/x'), { username: 'x', role: 'superadmin' })));
await t('inscription avec mot de passe refusée', assertFails(addDoc(collection(anon, 'demandes_inscription'), { nom: 'A', prenom: 'B', email: 'a@b.be', telephone: '1', raison: '', username: 'ab', motdepasse: 'x', statut: 'en_attente', dateCreation: new Date() })));
await t('admin : adresses Google illisibles', assertFails(getDoc(doc(pwd('admin'), 'acces_google/' + ADR))));
await t('Google non autorisé : pas de fiche super admin', assertFails(setDoc(doc(goo('intrus', 'intrus@example.com'), 'users/intrus'), { username: 'x', role: 'superadmin', email: 'intrus@example.com', connexionGoogle: true, derniereConnexion: null, dateCreation: new Date() })));
await t('Google non autorisé : config illisible', assertFails(getDoc(doc(goo('intrus', 'intrus@example.com'), 'config/version'))));
await t('Google non autorisé : pas de journal de connexion', assertFails(addDoc(collection(goo('intrus', 'intrus@example.com'), 'connexions_log'), { uid: 'intrus' })));
await t('mot de passe : config lisible', assertSucceeds(getDoc(doc(pwd('membre'), 'config/version'))));
await t('Google autorisé : crée sa fiche super admin', assertSucceeds(setDoc(doc(goo('hg', ADR), 'users/hg'), { username: 'Hélène (Google)', role: 'superadmin', email: ADR, connexionGoogle: true, derniereConnexion: null, dateCreation: new Date() })));
await t('Google autorisé : coffre lisible', assertSucceeds(getDoc(doc(goo('hg', ADR), 'passwords_vault/membre'))));
await env.withSecurityRulesDisabled(async (c) => { await deleteDoc(doc(c.firestore(), 'acces_google/' + ADR)); });
await t('accès Google retiré : coffre refusé', assertFails(getDoc(doc(goo('hg', ADR), 'passwords_vault/membre'))));
await t('mot de passe Google volé ailleurs : faux fournisseur refusé', assertFails(getDoc(doc(env.authenticatedContext('hg', { email: ADR, email_verified: false, firebase: { sign_in_provider: 'google.com' } }).firestore(), 'passwords_vault/membre'))));

// V83 : archivage automatique (3 mois sans connexion)
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'membres/membre'), { prenom: 'P', archive: true, archiveAuto: true }); });
await t('membre : met à jour sa fiche', assertSucceeds(updateDoc(doc(pwd('membre'), 'membres/membre'), { telephone: '0470' })));
await t('membre : ne se désarchive pas lui-même (fiche)', assertFails(updateDoc(doc(pwd('membre'), 'membres/membre'), { archive: false })));
await t('membre : ne se désarchive pas lui-même (compte)', assertFails(updateDoc(doc(pwd('membre'), 'users/membre'), { archive: false })));
await t('admin : archive et réactive un membre', assertSucceeds(updateDoc(doc(pwd('admin'), 'membres/membre'), { archive: false, dateReactivation: 'x' })));

// V84 : veille des 6 mois sans connexion admin
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), 'public/activite_admin'), { derniere: new Date() }); });
await t('veille admin : date lisible par tous', assertSucceeds(getDoc(doc(anon, 'public/activite_admin'))));
await t('veille admin : l’admin note sa connexion', assertSucceeds(setDoc(doc(pwd('admin'), 'public/activite_admin'), { derniere: serverTimestamp() })));
await t('veille admin : un membre ne peut pas la changer', assertFails(setDoc(doc(pwd('membre'), 'public/activite_admin'), { derniere: serverTimestamp() })));
await t('veille admin : date choisie à la main refusée', assertFails(setDoc(doc(pwd('admin'), 'public/activite_admin'), { derniere: new Date('2030-01-01') })));
await t('veille admin : autre document public refusé', assertFails(getDoc(doc(anon, 'public/autre'))));

await env.cleanup();
console.log(`\n${ok} tests réussis, ${ko} échec(s)`);
process.exit(ko ? 1 : 0);
