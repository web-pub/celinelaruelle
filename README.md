# Site Céline Laruelle — Coach scolaire

Version : **celinelaruelle V61**
Projet Firebase : **celinelaruellecoach** — Dépôt GitHub : **celinelaruelle**

Structure volontairement plate (aucun sous-dossier, à part `assets/` qui contient tout directement) :
```
index.html (accueil vitrine), qui-suis-je.html, accompagnement.html, livres.html, blog.html, article.html, contact.html,
login.html, inscription.html, admin.html, super.html, membre.html,
mentions-legales.html, rgpd.html, cgv.html, firestore.rules, README.md
assets/style.css, assets/fonts.css (+ polices .woff2), assets/celine-photo.jpg/.webp, assets/og-image.jpg, assets/favicon.svg
sitemap.xml, robots.txt
assets/firebase-config.js, version.js, auth.js, dashboard-common.js, vault.js, membre.js
```

Site en deux parties :
- **Partie publique** (`index.html`) : vitrine "publicitaire", ton sobre et élégant, crème/brun/taupe.
- **Partie privée** : connexion par identifiant + mot de passe, 3 niveaux :
  - **Super Admin** : identifiant `HeleneL` → `super.html`
  - **Admin** : identifiant `Celine` → `admin.html`
  - Les mots de passe ne sont **jamais** écrits dans ce dépôt (il est public).
  - **Membre** : créé via demande sur `inscription.html`, validée par l'Admin → `membre.html`

## V86 — Défi CEB / CE1D : jours passés

- « Défi précédent » ouvre les défis des jours passés, jusqu'au premier jour (21 mars). Le défi d'un jour passé affiche sa date (ex. « Défi du mercredi 24 mars »).
- Pas de « Défi suivant » sur le défi du jour : demain n'est pas encore ouvert. Le bouton n'apparaît que pour revenir vers aujourd'hui après être allé en arrière.
- Boutons masqués (et non grisés) quand ils ne servent pas, et cachés au chargement (pas d'affichage provisoire).
- Aucun changement Firestore.

## V85 — Publication de la convention : confirmation dans la page

- Plus de fenêtre de confirmation du navigateur : le bouton demande un 2e clic (30 secondes) pour publier.
- Règles Firestore inchangées (en-tête V84).

## V84 — Veille : site hors ligne après 6 mois sans connexion admin

- Règle fixe d'Hélène : si ni Céline ni le super admin ne se sont connectés depuis 6 mois, le site est mis hors ligne sur GitHub (GitHub Pages désactivé, rien n'est supprimé). Alerte (ticket GitHub) à 5 mois.
- Date écrite dans public/activite_admin à chaque connexion admin (une date, rien d'autre). Automate mensuel veille-admin.yml + outils/veille_admin.py. Secret PAGES_TOKEN (jeton du compte web-pub) nécessaire pour la désactivation.
- Règles : bloc public/activite_admin (5 tests).

## V83 — Archivage automatique après 3 mois sans connexion

- Règle fixe d'Hélène : un membre (jamais Céline, le super admin ni le compte démo) sans connexion depuis 3 mois est archivé automatiquement à l'ouverture de l'administration. Archivage seulement, aucune suppression.
- Un membre archivé ne peut plus se connecter (message : contacter Céline). Liste « Membres archivés » avec bouton « Réactiver ».
- La fiche membre note maintenant la date de dernière connexion (elle restait vide : liste de l'admin et purge RGPD).
- Règles : un membre ne peut pas se désarchiver lui-même (tests ajoutés). Plus d'affichage « Chargement... » dans la liste des membres.

## V82 — Mots de passe : 10 caractères minimum

- Règle commune aux 3 sites d'Hélène : tout mot de passe de compte fait au moins 10 caractères (avant : 6), toujours lettres et chiffres uniquement.
- Contrôlé à la création d'un membre, dans le coffre (nouveau mot de passe), au changement par le membre et au changement trimestriel ; textes d'aide et message d'erreur mis à jour.
- Les mots de passe actuels plus courts restent valables pour se connecter ; la règle s'applique au prochain changement.

## V81 — Adresse retirée des pages publiques

- L'adresse précise n'apparaît plus nulle part (pieds de page, contact, mentions légales, CGV, données lues par Google) : seulement « Huy », et « près de l'Athénée de Huy » là où un lieu est utile.
- Règles Firestore inchangées (en-tête toujours V79).

## V80 — Mentions légales : propriété du contenu

- Les textes, articles, photos et livres appartiennent à Céline ; le code et la mise en page à Hélène (aligné sur l'article 3 de la convention).
- Règles Firestore inchangées (en-tête toujours V79).

## V79 — Convention : 15 jours pour lire et signer

- Après la publication d'une nouvelle version, Céline a 15 jours pour la lire et la signer. Pendant ce délai, elle utilise le site normalement.
- Un bandeau en haut de l'administration affiche le décompte (jours, puis heures le dernier jour), la date limite, et deux boutons : « Lire la convention » (onglet Convention) et « Signer » (fenêtre que l'on peut fermer).
- Après 15 jours sans signature, la fenêtre de signature devient bloquante (seule autre issue : se déconnecter).
- Le décompte part de la date de publication enregistrée par le serveur. Il est contrôlé dans le navigateur : les règles Firestore ne changent pas.

## V78 — Accès Hexelya

- Le lien s'appelle « Accès Hexelya ».
- Règles : un compte Google non autorisé est traité comme non connecté partout (rien de lisible ni d'écrivable au-delà d'un visiteur). Trois tests ajoutés.

## V77 — Connexion Google du Super Admin et tests des règles

- Lien discret « Accès Hexelya (compte Google) » sur la page de connexion : connexion Google réservée à Hélène.
- L'adresse Google autorisée n'est pas dans le code public : document `acces_google/{adresse}` (lisible et modifiable par le Super Admin seul). Le supprimer coupe l'accès Google tout de suite.
- À la première connexion Google, la fiche Super Admin de ce compte est créée (règle limitée à ce cas). Pas de changement trimestriel pour ce compte : sa sécurité est celle du compte Google (validation en deux étapes). L'identifiant habituel reste en secours.
- Tests automatiques des règles Firestore (`outils/regles/`, émulateur, aucune vraie donnée) à chaque modification des règles : coffre, compte démo Hexelya, rôles, inscription sans mot de passe, accès Google.

## V76 — Logo papillon un peu partout

- Fiches et plannings PDF (page CEB et CE1D) : le logo papillon remplace le rond jaune de l'en-tête et apparaît aussi dans le pied de page (`outils/pdf_ceb.py`, 7 PDF régénérés).
- Pied de page de toutes les pages publiques et en-tête des espaces connectés (admin, super admin, membre) : logo papillon devant « Céline Laruelle ».

## V75 — Carte qui tourne toute seule et Céline en bonnet de Noël

- La carte « Joyeux Noël / et bonne année 2027 » tourne toute seule en 3D, un peu plus vite que le livre, et ralentit quand une face est lisible. Immobile si l'appareil demande moins d'animations.
- Photo de l'accueil : Céline avec un bonnet de Noël (`celine-photo-noel.webp`) ; la photo habituelle et le ruban reviennent d'eux-mêmes le 03/01/2027 à 23 h.

## V74 — Carte de vœux qui se retourne en 3D

- Deux images d'Hélène : « Joyeux Noël » devant, « et bonne année 2027 » derrière. La carte se retourne en 3D au survol de la souris (ordinateur), au toucher (téléphone) et avec Entrée ou Espace (clavier). Sans animation si l'appareil demande moins d'animations.
- Accueil et page de connexion des membres. Toujours retirée d'elle-même le 03/01/2027 à 23 h.

## V73 — Bannière de fin d'année aux couleurs du site

- Nouvelle image choisie par Hélène (tons crème et cuivre) : `fetes-2027-celine.webp` sur ordinateur (bannière de 940 px maximum), `fetes-2027-celine-mobile.webp` sur téléphone et dans la carte de connexion. Anciennes images retirées. Toujours retirée d'elle-même le 03/01/2027 à 23 h.

## V72 — Bannière de fin d'année

- Bannière « Joyeux Noël et bonne année 2027 » (image fournie par Hélène) sur l'accueil, sous le menu, et en haut de la page de connexion des membres. Image entière sur ordinateur, partie texte sur téléphone et dans la carte de connexion (WebP). Retrait automatique le 03/01/2027 à 23 h, heure belge (assets/fetes-2027.js).

## V71 — Retour au site de base

- Règle en dur : logo HL (lien vers hexelya.web.app) sur toutes les pages publiques ; contrôle automatique à chaque publication (croix rouge sur GitHub si une page publique n'a pas le logo).
- Retour au site de base : habillage de Noël retiré (couleurs, guirlande, neige, boules, carte de vœux, chapeaux). Les fichiers noel.js, noel.css et chapeau-noel.svg sont supprimés. Le ruban adhésif revient sur la photo. Restent en place : protection des mots de passe (V66) et logo HL (V69).

## V70 — Vœux de Noël et chapeau de Père Noël

- Carte de vœux sous le menu de l'accueil (visible jusqu'au 03/01/2027 23 h) avec guirlande lumineuse, boules et cadeaux dessinés ; chapeau de Père Noël sur le logo ; sapin flottant retiré.
- Message : Céline souhaite de belles fêtes et une belle année 2027, avec un mot sur le coaching et un bouton « Prendre rendez-vous ».
- Chapeau de Père Noël aussi sur la photo de Céline (le ruban adhésif revient après les fêtes).

## V69 — Signature Hexelya (logo HL)

- Logo HL en bas à droite des pages publiques, avec un lien vers Hexelya, comme sur le site des Cabots. Sur téléphone, il passe au-dessus de la barre de contact.

## V68 — Noël renforcé (Céline, grande fan de Noël)

- Noël renforcé : guirlande lumineuse qui clignote, sapin illuminé avec étoile, boules qui se balancent, plus de neige. Sapin et boules sur grand écran seulement (dans les marges, rien ne cache le texte ni les boutons) ; sur téléphone : guirlande, neige et couleurs. Arrêt automatique le 03/01/2027 à 23 h.
- Version « fan » sur ce site (`--noel-fan:1`) : plus d'ampoules, 6 boules, sapin plus grand, plus de flocons.

## V67 — Habillage de Noël jusqu'au 03/01/2027 à 23 h

- `assets/noel.js` et `assets/noel.css` sur toutes les pages : couleurs de Noël (rouge, vert sapin, or), guirlande fine en haut de l'écran, neige légère dessinée en CSS.
- Arrêt automatique le dimanche 3 janvier 2027 à 23 h, heure belge : la classe `noel` n'est plus posée, le site reprend ses couleurs sans nouvelle publication.
- Pas de neige si l'appareil demande moins d'animations, ni à l'impression. Les fichiers peuvent être retirés après le 3 janvier.

## V66 — Mots de passe visibles par le Super Admin seul, par aucun autre moyen

- Règle d'Hélène : les mots de passe restent visibles dans le coffre `passwords_vault`, pour le Super Admin seul. Personne d'autre ne doit pouvoir les voir, par aucun moyen.
- Le formulaire d'inscription ne demande plus de mot de passe (il était lisible par l'admin dans `demandes_inscription`). À la validation, l'admin donne un mot de passe par défaut, à changer à la première connexion ; le nouveau mot de passe ne va que dans le coffre.
- Les anciennes demandes en attente perdent leur mot de passe à l'ouverture de l'onglet Membres.
- Sauvegardes et exports : aucun champ `motdepasse`, quelle que soit la collection.
- `firestore.rules` : une demande d'inscription ne peut plus contenir de champ `motdepasse`.

## 1. Mise en place Firebase

1. Le projet Firebase **celinelaruellecoach** est déjà créé, et ses clés sont déjà collées dans `assets/firebase-config.js`.
2. **Authentication > Sign-in method** → active **Email/Password**.
3. **Firestore Database** → crée la base en mode production (les règles sont dans `firestore.rules`, à coller dans l'onglet "Règles").

## 2. Créer les deux premiers comptes (Super Admin + Admin)

Ces deux comptes doivent être créés une seule fois, à la main, car aucun compte n'existe encore pour valider les autres :

1. **Authentication > Users > Ajouter un utilisateur** :
   - Email : `helenel@celinelaruelle.local` / mot de passe : à choisir, à ne pas noter ici
   - Email : `celine@celinelaruelle.local` / mot de passe : à choisir, à ne pas noter ici
2. Note l'UID généré pour chacun.
3. Dans **Firestore**, crée à la main :
   - `users/{UID_HeleneL}` → `{ username: "HeleneL", role: "superadmin", email: "", derniereConnexion: null }`
   - `users/{UID_Celine}` → `{ username: "Celine", role: "admin", email: "", derniereConnexion: null }`
   - `passwords_vault/{UID_HeleneL}` → `{ nom: "Laruelle", prenom: "Hélène", username: "HeleneL", motdepasse: "<à saisir dans la console>", role: "superadmin", derniereConnexion: null }`
   - `passwords_vault/{UID_Celine}` → `{ nom: "Laruelle", prenom: "Céline", username: "Celine", motdepasse: "<à saisir dans la console>", role: "admin", derniereConnexion: null }`

Une fois connectée, HeleneL peut ajouter d'autres admins/membres directement depuis l'interface.

## 3. Déploiement sur GitHub Pages

1. Crée un repo GitHub nommé `celinelaruelle`.
2. Dépose tout le contenu de ce ZIP à la racine du repo.
3. **Settings > Pages** → source : branche `main`, dossier `/ (root)`.
4. Le site est ensuite accessible à `https://<ton-compte>.github.io/celinelaruelle/`.

## 4. Collections Firestore

### `users`
| Champ | Type | Description |
|---|---|---|
| username | string | identifiant de connexion |
| role | string | `superadmin` \| `admin` \| `membre` |
| email | string | email de contact |
| derniereConnexion | timestamp | mise à jour à chaque connexion |
| dateCreation | timestamp | date de création du compte |

### `passwords_vault` (lecture réservée au Super Admin)
| Champ | Type | Description |
|---|---|---|
| nom, prenom | string | identité |
| username | string | identifiant |
| motdepasse | string | mot de passe en clair (voir note sécurité ci-dessous) |
| role | string | rôle du compte |
| derniereConnexion | timestamp | dernière connexion |

### `membres`
| Champ | Type | Description |
|---|---|---|
| nom, prenom, email, telephone | string | coordonnées du parent |
| username | string | identifiant de connexion |
| raisonInitiale | string | motif renseigné à l'inscription |
| derniereConnexion, dateCreation | timestamp | suivi |

### `enfants`
| Champ | Type | Description |
|---|---|---|
| membreId | string | UID du parent |
| nom, prenom, dateNaissance, ecole, classe | string | identité de l'enfant |

### `journal_entries` — le "journal de classe"
| Champ | Type | Description |
|---|---|---|
| enfantId, membreId | string | références |
| categorie | string | Général / Devoirs / Comportement / Points positifs / À travailler |
| contenu | string | texte de l'entrée |
| auteur | string | "Céline" |
| dateAffichage, dateCreation | — | date lisible + tri |

### `planning_disponibilites`
| Champ | Type | Description |
|---|---|---|
| date | string (AAAA-MM-JJ) | date du créneau |
| heureDebut, heureFin | string | horaires |
| placesMax | number | places disponibles |

### `reservations`
| Champ | Type | Description |
|---|---|---|
| membreId | string | UID du membre |
| disponibiliteId | string | référence au créneau |
| statut | string | `confirmee` |
| dateReservation | timestamp | date de la réservation |

### `compta_categories` — catégories de charges personnalisables
| Champ | Type | Description |
|---|---|---|
| nom | string | nom de la catégorie |
| deductibilite | number | % déductible |
| amortissable | boolean | `true` si le bien doit être étalé sur plusieurs années |
| dureeAns | number | durée d'amortissement en années (si amortissable) |

### `compta_achats`
| Champ | Type | Description |
|---|---|---|
| date | string | date de l'achat |
| fournisseur | string | fournisseur |
| montantTVAC | number | montant TVAC |
| categorie, deductibilite, amortissable, dureeAns | — | copiés depuis la catégorie choisie au moment de l'achat |

### `compta_ventes`
| Champ | Type | Description |
|---|---|---|
| numeroFacture | string | ex. "2026 001" (compteur annuel automatique) |
| date, client, description, montant | — | détails de la vente |

Le **P&L simplifié** (en haut de l'onglet Compta) calcule, pour l'année choisie : total des ventes − charges déductibles de l'année (un achat amortissable ne compte que pour `montant / durée` par an, sur sa période d'amortissement).

### `boutique_produits`
| Champ | Type | Description |
|---|---|---|
| nom, description, prix | — | fiche produit |
| type | string | `precommande` \| `stock` |
| stock | number/null | stock restant |

### `commandes`
| Champ | Type | Description |
|---|---|---|
| membreId, membreNom, produitId, produitNom, quantite | — | commande |
| statut | string | `en_attente`, à faire évoluer manuellement dans Firestore |
| date | string | date de commande |

### `livres`
| Champ | Type | Description |
|---|---|---|
| titre, description | string | présentation du livre |
| statut | string | `bientot` \| `precommande` \| `disponible` |
| prix | number/null | prix affiché si défini |
| code | string | code du livre (ISBN ou référence interne) |
| couverture | string | chemin de l'image (par défaut `assets/livre-cover.jpg`) |
| publie | boolean | `true` = visible sur la page publique `livres.html` |
| dateCreation | timestamp | pour le tri |

Les commandes de livres se font via la **Boutique** (voir `boutique_produits` et `commandes` ci-dessous) : ajoute le livre comme produit dans l'onglet Boutique pour que les membres puissent le commander depuis leur espace.

### `site_content` — contenu éditable des pages publiques
| Champ | Description |
|---|---|
| document `global` | contient un champ texte par bloc éditable (voir l'onglet "Contenu" en Admin/Super Admin) : accueil, qui-suis-je, accompagnement, contact. Un champ vide = le texte par défaut du site reste affiché. |

### `blog_articles`
| Champ | Type | Description |
|---|---|---|
| titre, contenu | string | contenu de l'article |
| publie | boolean | `true` = publié ou programmé ; `false` = brouillon |
| image | string | facultatif : `assets/...` ou `https://...`, format 1200 × 630 (V25) |
| datePublication | timestamp | mise en ligne automatique à cette date (V23) ; rythme conseillé : dimanche 20h30, toutes les 2 semaines |
| dateAffichage | string | date lisible affichée sur le blog |
| dateCreation | timestamp | pour le tri |

Note : un article programmé est déjà lisible via l'API Firestore avant sa date (seul l'affichage du blog attend la date). Ne rien programmer de confidentiel.

⚠️ La première fois que la page `blog.html` charge les articles publiés, Firestore peut demander de créer un **index composite** (champ `publie` + tri par `dateCreation`) : un lien apparaît directement dans la console du navigateur (F12) pour le créer en un clic.

### `demandes_inscription`
| Champ | Type | Description |
|---|---|---|
| nom, prenom, email, telephone, raison | string | infos du formulaire public |
| username, motdepasse | string | identifiants choisis (supprimés idéalement une fois le compte créé) |
| statut | string | `en_attente` \| `valide` \| `refuse` |

### `config`
| Document | Description |
|---|---|
| `compteur_factures_<année>` | compteur auto-incrémenté pour la numérotation des factures |

### `connexions_log`
| Champ | Type | Description |
|---|---|---|
| uid, username, role | — | qui s'est connecté |
| date | timestamp | quand |

## 5. Notes de sécurité importantes

- Les mots de passe en clair dans `passwords_vault` ne sont lisibles que par le compte **HeleneL** (règle Firestore dédiée). Comme convenu, ce site ne contient pas d'informations sensibles ; ce compromis reste néanmoins un risque technique si le compte Super Admin était compromis.
- **Réinitialisation de mot de passe d'un autre compte** : Firebase (SDK client, sans backend) ne permet pas de changer le mot de passe d'un autre utilisateur directement. Deux options :
  1. Le membre utilise "mot de passe oublié" (à ajouter si souhaité) ;
  2. HeleneL réinitialise depuis la console Firebase (Authentication), puis met à jour la valeur affichée dans l'onglet "Mots de passe".
  Une évolution possible : ajouter une Cloud Function pour automatiser cela complètement.
- Tout texte venant de Firestore ou d'un formulaire est échappé avant affichage (`esc()` et `jsArg()` dans `assets/firebase-config.js`), contre les injections de code (XSS).
- Toute page privée vérifie le rôle avant d'afficher quoi que ce soit (`protegerPage` dans `auth.js`).

## 6. Versions

Chaque nouvelle livraison est fournie en ZIP nommé `celinelaruelle_V0X.zip`, avec :
- Le numéro de version mis à jour dans `assets/version.js` (affiché sur Admin et Super Admin) et en en-tête de `firestore.rules`.
- Les règles Firestore à jour, à recoller dans la console Firebase.

## 7. Informations légales du site

Céline Laruelle — Huy — BCE 0797006834 (non assujettie à la TVA).
Copyright © Céline Laruelle. Copie du site et du code interdite (mentions légales sur le site).

## 8. SEO (V24)

- Adresse de base du site : `https://web-pub.github.io/celinelaruelle/`. Si un nom de domaine est ajouté, remplacer cette adresse dans les balises `canonical`, `og:*`, le JSON-LD de `index.html`, `article.html` (`BASE_URL`), `sitemap.xml` et `robots.txt`.
- Liste du blog (V27) : cadre horizontal façon « Cabots » (vignette, titre, une ligne de résumé, « Lire plus » qui déplie l'article). Sans image, la vignette `assets/blog-defaut.jpg` (papillon) est utilisée.
- Chaque article du blog a sa propre page : `article.html?id=<id Firestore>` (titre, description, données structurées BlogPosting).
- Données structurées : ProfessionalService + Person (accueil), FAQPage (accompagnement).
- Polices hébergées sur le site (plus de Google Fonts). Images en WebP avec repli JPG.
- Pages privées (connexion, admin, membre) en `noindex`.

## 9. Livre des recettes (V26)

Collection `compta_recettes` (Admin et Super Admin) : journal chronologique des sommes encaissées.

| Champ | Contenu |
|---|---|
| numero | R<année>-001, continu par année (compteur `config/compteur_recettes_<année>`) |
| date | date d'encaissement (AAAA-MM-JJ) |
| client, description | client et prestation |
| refPiece | n° de facture ou de reçu (facultatif) |
| modePaiement | Virement, Espèces, Bancontact, Payconiq, Autre |
| montant | montant reçu en € |
| statut | `valide` ou `annulee` |
| historique | liste {le, par, action, detail} : création, modification (motif obligatoire), annulation (motif obligatoire) |

Seule la dernière recette de l'année peut être supprimée (son numéro est réutilisé). Les autres sont annulées : le numéro reste, le montant ne compte plus. Export CSV pour Excel (séparateur `;`, virgule décimale).

## 10. Compta en sous-onglets (V28)

L'onglet Compta (Admin et Super Admin) a 4 sous-onglets : P&L, Achats (avec les paramètres des catégories de charges), Ventes, Livre des recettes. Le dernier sous-onglet ouvert est retenu pendant la session (`sessionStorage`).

## 11. Part déductible (V29)

Achats : colonne « Montant déductible » = montant TVAC × % de déductibilité (biens amortissables : total et montant par an). P&L : détail des charges de l'année par catégorie (montant de l'année, %, montant déductible). Le % est celui enregistré sur l'achat au moment de l'encodage.

## 12. Smartphone (V30)

Onglets des espaces privés sur plusieurs lignes (plus d'onglet caché hors de l'écran). Corrections Safari iPhone : champs de date et listes déroulantes limités à la largeur de l'écran, `overflow-x:hidden` en repli quand `clip` n'est pas reconnu, pas d'agrandissement automatique du texte. Fenêtres limitées à la hauteur réelle de l'écran (`dvh`).

## 13. SEO, suite (V31)

- 4 pages ciblées (une recherche Google = une page) : `methode-de-travail.html`, `stress-examens.html`, `confiance-en-soi.html`, `devoirs-parents.html`. Données structurées Service + FAQPage + BreadcrumbList. Générées à partir d'un même gabarit (celui d'accompagnement.html).
- Liens internes : bloc « Les besoins les plus fréquents » (accompagnement), « Je peux vous aider pour… » et « Derniers conseils du blog » (accueil, 3 derniers articles publiés).
- Fil d'Ariane (BreadcrumbList) sur les pages publiques.
- `404.html` (personnalisée en V32 : papillon animé, « Oups, cette page a séché les cours », retour accueil/blog, 6 liens utiles) : page d'erreur avec liens utiles (chemins absolus `/celinelaruelle/`, à adapter si nom de domaine).
- `sitemap.xml` : à compléter à la main avec les articles publiés (`article.html?id=...`).

## 14. Google Search Console

`googleba32b5e5b6a34871.html` (racine) : fichier de vérification Google Search Console pour la propriété `https://web-pub.github.io/celinelaruelle/`. Ne pas supprimer ni modifier, sinon la vérification est perdue.

## V33 — Convention d'utilisation (reprise des Cabots)

- Nouvel onglet **Convention** dans `admin.html` et `super.html` (script `assets/convention.js`).
- Le Super Admin publie une version (texte + empreinte SHA-256). Une version publiée est définitive.
- À sa connexion, Céline (Admin) voit une fenêtre bloquante tant que la dernière version n'est pas signée (seule autre issue : se déconnecter).
- Céline voit seulement « signée ». La date, le nom et l'historique ne sont visibles que du Super Admin.
- Nouvelles collections Firestore : `contrat_versions` (numero, texte, empreinte, datePublication) et `contrat_acceptations` (versionId, numero, empreinte, nomRepresentant, qualite, uid, navigateur, dateAcceptation). Ni modification ni suppression possibles.
- Le texte de la convention est stocké dans Firestore, jamais dans ce dépôt (public).

## V34 — Sécurité et données

Nouveau fichier `assets/securite.js` (Admin, Super Admin, Membre), appelé par `protegerPage` après la connexion. La convention reste gérée par `assets/convention.js` (V33).

- **Mot de passe trimestriel** : changement obligatoire au 1er janvier, 1er avril, 1er juillet, 1er octobre (fenêtre bloquante, seule autre issue : se déconnecter). Prévenu 7 jours avant. Bouton cadenas dans l'en-tête pour le changer à tout moment. Champ `users/{uid}.dateDernierChangementMdp` ; le coffre (`passwords_vault`) est mis à jour. Le compte démo n'est pas concerné. Premier passage : la date est notée, l'obligation démarre au trimestre suivant.
- **Compte démo « Hexelya »** (mot de passe `hexelya`, données fictives) : créé par le Super Admin (onglet Données) ; l'Admin le voit mais ne peut ni le modifier ni le supprimer (règles `pasLeCompteDemo()`).
- **Onglet « Données »** : export Excel (Admin et Super Admin, sans mots de passe) ; sauvegarde complète JSON (Super Admin, sans mots de passe, date de la dernière sauvegarde dans `config/derniere_sauvegarde`) ; purge RGPD (Super Admin : demandes refusées > 3 mois, connexions > 1 an, liste des familles sans connexion depuis 1 an).
- **Formulaire d'inscription** : champs et tailles limités par les règles (anti-spam).
- **Menus en tuiles** : ~46 px, icône 18 px, 5 par ligne (ordinateur), 4 (tablette), 3 (téléphone). Aucun émoji sur le site.
- `assets/xlsx-0.18.5.full.min.js` : SheetJS (écriture Excel uniquement), chargé seulement au clic sur « Exporter ».

## V35 — Site plus vendeur, icônes dessinées
- Accueil réorganisé : chiffres concrets, 2 cartes (parcours, accompagnement), bloc « Comment ça se passe ? » en 4 étapes, besoins avec icônes, section livre séparée avec couverture réduite.
- Couleur d'accent terracotta (#A65A43) pour les boutons principaux ; texte plus foncé et plus lisible.
- Barre « Appeler / Prendre contact » fixée en bas de l'écran sur smartphone (pages publiques).
- Témoignages et tarifs : sections cachées tant qu'elles ne sont pas remplies dans l'onglet Contenu.
- Plus aucun émoji ni symbole (→ ← ▾ +) : icônes SVG dessinées aux couleurs du site.
- Mot de passe de départ (compte créé par l'admin) : changement obligatoire à la première connexion (`users.mdpParDefaut`).
- Page 404 : une pointe d'humour belge.

## V36 — Demande d'avis aux parents
- À la prochaine connexion d'un parent (rôle membre, hors compte démo) : fenêtre « Votre avis compte pour Céline ».
  - Bouton « Laisser un avis Google » : affiché dès que le lien est renseigné dans Contenu > Avis Google (fiche Google Business validée).
  - Formulaire de témoignage pour le site : prénom seulement, accord de publication coché, 800 caractères max. (collection `temoignages`).
  - « Plus tard » : redemandé après 30 jours. « Non merci » : plus jamais. Réponse notée dans `users.avisDemande`.
- Admin / Super Admin, onglet Contenu : témoignages reçus, « Afficher sur l'accueil » (emplacement 1 à 3), suppression (retire aussi de l'accueil).
- Règles : création limitée aux familles connectées, champs contrôlés ; lecture et modération réservées à l'Admin / Super Admin.

## V37 — Dossier annuel IPP (partie 2)
- Compta > P&L : sous le P&L, les cases de la déclaration IPP pour l'année choisie (cadre XIV et cadre XVIII, profession libérale) :
  1650-96 recettes (livre des recettes), 1656-90 cotisations sociales, 1657-89 autres frais (amortissements compris), 1668-78 si activité complémentaire. Colonne de droite : 2650-66, 2656-60, 2657-59, 2668-48.
- Codes repris du document préparatoire officiel du SPF Finances, exercice d'imposition 2026 (revenus 2025) : à revoir chaque année (`assets/ipp.js`, constante IPP_CASES).
- Contrôle : écart entre le livre des recettes et les ventes, achats sans catégorie.
- Bouton « Télécharger le dossier IPP (Excel) » : onglets IPP partie 2, Livre des recettes, Frais, Amortissements.

## V38 — Blog : rythme hebdomadaire, En bref, maillage interne
- Un article par semaine (dimanche 20h30) : ECART_JOURS = 7.
- Champ « En bref » (2-3 phrases) : encadré en tête d'article et meta description (réponse directe pour Google).
- Champ « Thème » : bouton vers la page de services liée et articles du même thème en premier dans « À lire aussi ».
- Champ « Document à télécharger » (PDF du dossier assets) : bouton de téléchargement sous l'article.
- 20 illustrations dessinées supplémentaires ; PDF « Plan de révision CEB 2027 en 12 semaines » (assets/plan-revision-ceb-2027.pdf).

## V39 — Calendrier 2027, photos libres de droit, Facebook automatique
- 25 articles (fichier « Coaching scolaire Huy 25 articles V01.01 ») programmés avec les autres : un article chaque dimanche 20h30, de janvier à décembre 2027. Les articles en doublon sont passés en brouillon (rien n'est supprimé).
- Photos libres de droit (licence Unsplash) : `scripts/photos-blog.json` + tâche GitHub `photos-blog.yml` qui les télécharge dans `assets/` (1200 x 630). Le site sert ses propres images : pas d'appel à un serveur tiers pour les visiteurs. Crédit « Photo : Unsplash » sous l'image.
- Liens https cliquables dans le texte des articles (`texteAvecLiens`).
- Facebook : tâche GitHub `facebook-blog.yml` (dimanche 20h40) qui publie le nouvel article sur la page de Céline (photo + En bref + lien) et ajoute les articles au sitemap. Inactive tant que les secrets `FB_PAGE_ID` et `FB_PAGE_TOKEN` ne sont pas créés. Lancement manuel possible en « essai à blanc ».

## État au 22/12/2026 (point de reprise)
- En ligne : V60 (GitHub Pages) ; règles Firestore V49 publiées, identiques à `firestore.rules`.
- Blog : 46 articles programmés en 2027 (dimanche 20h30, du 03/01 au 12/12) + 9 brouillons « Doublon » réactivables. Contenu dans Firestore `blog_articles`.
- Tâches GitHub : `photos-blog.yml` (photos Unsplash) ; `facebook-blog.yml` inactive tant que les secrets `FB_PAGE_ID` et `FB_PAGE_TOKEN` manquent.
- À faire : supprimer la branche `import-temp` (vide) ; secrets Facebook après le pas-à-pas de Céline ; vérification vidéo Google Business puis description, horaires « sur rendez-vous » et catégorie « Centre de coaching » ; livre des recettes 2026 vide (2 ventes encodées) ; première sauvegarde depuis l'onglet Données.

## V40 — Article introuvable
- Article inexistant, en brouillon ou pas encore publié : page dans l'esprit de la 404 (« Cet article fait l'école buissonnière »), titre « Article introuvable », exclue de Google (noindex) au lieu d'un simple message d'erreur indexable.

## V41 — Charte « Terre et miel »
- Couleurs : fond papier #F7F0E4, encre #2B2622, terracotta #B4482A (boutons, mots clés), brun chaud #3B2A22 (sections sombres, pied de page), miel #E3A72F (touches), rose poudré #F2C4B3. Plus de vert.
- Polices : Fraunces (titres) et Caveat (annotations), auto-hébergées (licence SIL OFL), Jost pour le texte.
- Effets : grain de papier, soulignement tracé à la main, forme miel et pointillés derrière la photo, ruban adhésif, tampon « Sur rendez-vous · Huy » (rotation coupée si l'appareil demande moins d'animations), cartes de chiffres penchées, vague vers la section brune, surligneur sur la citation, bande d'appel terracotta.
- Couverture du livre : proportions 3:4 imposées, jamais recadrée ni étirée (accueil et page Livres).

## V42 — Logo
- Logo Google « tampon » (disque terracotta, papillon, Céline Laruelle, Coach scolaire · Huy) : `assets/logo-celine.png` (720 x 720), déclaré dans les données structurées (`logo`).
- Icône d'onglet simplifiée (papillon sur disque terracotta) : `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180), `icone-192.png`, `icone-512.png`.

## V43 — Pages intérieures au style « Terre et miel »

- Logo papillon (`assets/favicon.svg`) devant « Céline Laruelle » en haut de chaque page publique.
- En-têtes de page : forme miel à droite (remplace le demi-cercle pâle), papillon tracé en pointillés, titre souligné à la main, petite note manuscrite (Caveat).
- Cartes de contenu : trait d'encre et ombre miel ou rose décalée. Cartes de la page Contact à la même hauteur.
- Boutons principaux en terracotta. Bas des pages Accompagnement, Qui suis-je et des 4 pages « besoins » en bande terracotta, comme à l'accueil.
- Tuiles « besoins » : 4 sur une ligne sur ordinateur.
- Aucun champ Firestore ajouté. Textes nouveaux à faire relire par Céline : les notes manuscrites et « Et si on en parlait ? ».

## V44 — Vouvoiement partout

- Tous les textes du site passent au vouvoiement : Contact, demande d'accès, connexion, CGV, RGPD, messages d'erreur et de confirmation, espace membre, aides de l'espace admin.
- Le texte « Texte sous le titre de la page Contact » (`contact_lead`) peut être modifié depuis l'admin (onglet Contenus) : s'il y a été enregistré, c'est cette version qui s'affiche.

## V45 — Papillon qui s'envole

- Dans le bandeau du haut de chaque page publique (accueil compris), un papillon part du bas et monte vers le haut de la page en battant des ailes. Un trait en pointillés se dessine derrière lui, puis tout s'efface et le vol recommence (cycle de 8 s). Même principe que les pattes qui marchent du site des Cabots.
- Fichier `assets/papillon.js` (animation SVG, aucun service extérieur), styles en fin de `assets/style.css` (bloc V45).
- Sans JavaScript, le papillon fixe reste affiché. Si le visiteur a demandé moins d'animations à son appareil, le papillon reste posé en haut du trajet, sans mouvement.

## V46 — Effets 3D et micro-animations (choisis sur la page de démo)

- Livre en 3D (accueil et page Livres) : la couverture devient un vrai livre (tranche terracotta, pages, dos avec le logo) qui tourne doucement ; on le fait pivoter en le tirant. Couverture toujours en 3:4, sans déformation. Un livre qu'on vient de faire tourner ne suit pas le lien.
- Chemin des étapes (« Comment ça se passe ? », accueil) : un chemin en pointillés se dessine au défilement, un papillon le suit et allume chaque étape. Sur téléphone et tablette, les étapes passent en colonne avec la pastille à gauche.
- Photo en relief (accueil, Qui suis-je) : forme miel, pointillés, ruban et tampon bougent chacun à leur vitesse (souris sur ordinateur, défilement sur téléphone).
- Envol de papillons quand une demande est bien envoyée (demande d'accompagnement, devenir membre) : `window.envolPapillons(element)`.
- Fichier `assets/effets.js`, styles en fin de `assets/style.css` (bloc V46). Sans bibliothèque ni service extérieur. Tout s'arrête si le visiteur a demandé moins d'animations.
- Correction : « Deviens membre » → « Devenez membre » (page Livres).

## V47 — Articles lisibles dès l'arrivée, chemin des étapes corrigé

- Page article : titre plus compact, image réduite à côté du « En bref » sur ordinateur (bandeau bas de 96 px sur téléphone). Le début du texte se voit sans défiler.
- Chemin des étapes : le papillon glisse en douceur au lieu de sauter, reste posé sur la dernière étape, et le chemin finit plus tôt (le bas des étapes aux 3/4 de l'écran). Les pastilles pas encore atteintes restent pleines (brun) : le chemin ne se voit plus à travers.

## V48 — Intertitres et listes dans les articles

- `articleEnHtml()` (assets/firebase-config.js) met en forme le texte écrit en clair dans l'admin : une ligne courte sans ponctuation finale (seule ou en tête de paragraphe) devient un intertitre (h2, souligné miel) ; « 1. … » devient une liste numérotée, « - … » une liste à puces ; « 1. Titre court » suivi d'un paragraphe devient un intertitre numéroté. Tout le texte reste échappé (anti-XSS).
- Vérifié sur les 48 articles publiés : 203 intertitres reconnus, aucun faux positif repéré.
- Rien à changer dans la façon d'écrire les articles.

## V49 — Sitemap du blog automatique, publication Google Business de la semaine, images WebP

- `outils/maj_sitemap.py` + `.github/workflows/sitemap-blog.yml` : chaque lundi à 6 h, ajoute au sitemap les articles parus (lecture publique de la base, comme un visiteur ; aucune clé secrète). Lancement manuel possible dans l'onglet Actions.
- Super Admin, onglet Blog : panneau « Publication Google Business de la semaine » (`assets/google-business.js`) qui prépare le texte à partir du dernier article paru, avec « Copier le texte », lien vers la fiche et « C'est publié » (suivi dans `config/googleBusiness` : `dernierArticlePublie`, `datePublication`). Bandeau de rappel tant que ce n'est pas fait.
- Images : toutes les photos existent en WebP ; le site affiche le WebP (`imageWebp()`), le JPG reste pour le partage sur les réseaux sociaux. L'automate des photos crée aussi le WebP. Couverture du livre par défaut en WebP dans l'admin.
- `outils/controle_site.py` + `.github/workflows/controle-site.yml` : à chaque publication, refuse toute image JPG ou PNG affichée (hors favicons, logo et images de partage), toute image absente, toute photo d'article sans WebP et tout émoji. Croix rouge sur GitHub en cas d'erreur.
- Champ Firestore ajouté : `config/googleBusiness` (Super Admin et Admin, règles existantes de `config`).

### Clé web Firebase (22/12/2026)

- La clé web (`assets/firebase-config.js`) est publique par nature. Dans Google Cloud (Identifiants > Browser key), elle est limitée aux sites `https://web-pub.github.io/*` et `https://celinelaruellecoach.firebaseapp.com/*`, et aux 25 API Firebase. Attention : le navigateur n'envoie que le domaine (pas le chemin /celinelaruelle/), d'où `web-pub.github.io/*`.
- Les scripts GitHub Actions (sitemap, Facebook) lisent la base sans clé.
- Alerte GitHub « Google API Key » fermée (Won't fix) avec cette explication.

## V50 — Point rouge « nouvel article » dans l'espace membre

- Nouvelle tuile « Blog » dans l'espace membre (lien vers blog.html). Elle porte un point rouge qui pulse doucement quand un article est paru depuis la dernière visite du blog, et un encart « Nouveau sur le blog » (titre, début de l'article, bouton « Lire l'article ») s'affiche au-dessus des onglets. Même fonctionnement sur les sites des Cabots et de Lar'Allegria (règle d'Hélène).
- `assets/nouveaux-articles.js` : lit les articles publiés comme la page Blog (publication programmée respectée). Seule donnée gardée : la date de la dernière visite du blog, dans le navigateur du membre (localStorage), jamais envoyée. Premier passage : seulement les articles des 14 derniers jours.
- Le point s'éteint dès que le membre ouvre le blog, un article, ou clique sur la tuile.
- Aucune règle Firebase à changer (lecture publique des articles publiés, déjà permise).


## V51 — Bouton téléphone lisible au survol

- Bandes terracotta (accueil et pages intérieures) : au survol, le bouton du numéro de téléphone passe en fond blanc avec le texte terracotta (il restait blanc sur blanc).

## V52 — Liste du blog plus large

- Page Blog : liste élargie (1 120 px), titre sur une seule ligne (coupé par « … » s il est trop long, titre complet au survol), vignette au format des images (168 x 88), résumé sur une ligne. On voit environ 5 articles par écran sur ordinateur.
- Téléphone : vignette 96 x 64, titre sur 2 lignes maximum, sans résumé.

## V53 — Nouvelle ligne éditoriale du blog

- Intertitres « ## » reconnus (même s ils finissent par « ? »).
- Admin, article : champs « Titre pour Google » (60 caractères maximum) et « Description pour Google » (155 maximum), utilisés par la page article ; à défaut, titre et « En bref ».
- Plus de note de rythme sur la page Blog. Rythme : dimanche 20 h 30 pour les parents (vous), mercredi 20 h 30 pour les jeunes (tu).
- Sitemap du blog mis à jour le lundi et le jeudi.
- 5 nouvelles photos Unsplash dans scripts/photos-blog.json.

## V54 — Livre 3D fidèle au livre imprimé

- Le dos du livre 3D montre la vraie 4e de couverture (photo redressée, papier blanchi) : `assets/livre-dos.webp`.
- Tranche du livre dans le rose de la 4e de couverture (#F2D6E0), « Céline Laruelle » en italique foncé.
- Le dos photo s'applique au livre « Et si ce n'était pas de la mauvaise volonté ? » (ou à toute couverture avec `data-dos="assets/xxx.webp"`). Les autres livres gardent le logo.

## V55 — Ombre du livre 3D

- L'ombre au sol passe derrière le livre (elle se dessinait par-dessus le bas du livre quand il tourne). L'ombre intérieure de la couverture est retirée.

## V56 — L'ombre suit le livre

- L'ombre au sol change de largeur et se décale selon l'angle du livre (fine quand on voit la tranche, large quand on voit la couverture).

## V57 — Liens dans les articles

- Dans le texte d'un article, `[texte](https://adresse)` s'affiche comme un lien sur « texte ». Seules les adresses https sont acceptées ; le texte passe par esc().

## V59 — Compteur de pages sans cookie et onglet Statistiques

- Chaque page publique ajoute +1 au compteur du jour (collection `stats_vues`, documents `AAAA-MM-JJ__cle`, champs `n`, `jour`, `cle`). À l'arrivée, +1 aussi pour la provenance (Google, autre moteur, Facebook, Instagram, autre site, accès direct).
- Aucun cookie, aucun stockage sur l'appareil, ni IP ni identifiant : pas de bandeau de consentement. Code : `assets/compteur.js` (appel REST Firestore).
- Pages non comptées : admin, membre, super, login. Pas de comptage en local.
- Règles : un visiteur peut seulement ajouter +1 ; lecture réservée au super admin.
- Lecture : super admin > onglet Statistiques (7, 30 ou 90 jours). Rapport mensuel le 5 du mois.

## V58 — Page CEB et CE1D 2027

- Nouvelle page `ceb-ce1d.html` (menu « CEB et CE1D », pied de page, sitemap) : dates officielles 2027, règles de réussite (sources enseignement.be et prof.cfwb.be), liens vers les anciennes épreuves, défi du jour, plannings, fiches méthode, ateliers de Céline, FAQ, « Besoin d'aide ? Contactez Céline ».
- Défi du jour (`assets/defi.js`, `assets/defis-ceb-ce1d.json`) : 30 exercices CEB et 30 CE1D, originaux, **à faire relire par Céline**. Démarre le 21 mars 2027 ; avant, un exercice d'essai. Réponses gardées dans le navigateur (localStorage), rien n'est envoyé.
- PDF générés par `outils/pdf_ceb.py` (polices du site converties en TTF) : `planning-ceb-2027.pdf`, `planning-ce1d-2027.pdf` (page élève + page parents), 4 fiches méthode (`fiche-consignes`, `fiche-conversions`, `fiche-graphiques`, `fiche-carte-mentale`).
- Accueil : bandeau CEB/CE1D visible automatiquement du 1er mai au 25 juin 2027.
- Articles de thème « ceb » : le lien de service pointe vers la nouvelle page.

## V59 — Tableaux et formules dans les articles

- Un bloc de lignes « | a | b | » devient un tableau (la ligne « |---| » sépare l'en-tête ; nombres alignés à droite). Tout passe par esc().
- Une ligne qui contient =, ×, ÷ ou | n'est plus prise pour un intertitre (formules comme « P = 2 × 20 »).

## V60 — Affichage sans « saut »

- Règle d'Hélène, en dur sur tous ses sites : jamais de version provisoire (« Chargement… ») qui change sous les yeux du visiteur.
- `assets/affichage-sans-saut.js` (dans <head>) sur Blog, Article, Livres et défi CE1D : les zones marquées `data-sans-saut` sont masquées en gardant leur place, la dernière version vue dans ce navigateur est remise aussitôt, la zone est montrée dès que Firebase l'a remplie, et tout au plus tard après 1,5 s. Contenus publics uniquement.
- Test (image par image, Firebase ralenti à 1 s, 375 px) : 1re visite, liste masquée puis articles directement ; 2e visite, articles visibles en 0,07 s.


## V61 — Défi du jour complet et page CEB/CE1D pour le référencement

- 93 défis CEB et 93 défis CE1D (au lieu de 30) : un nouveau chaque jour du 21 mars au jour de l'épreuve. Le jour est calculé à l'heure de Bruxelles, donc le même défi pour tout le monde.
- Chaque défi a une explication (e) et un rappel de théorie (t). Après la réponse : « Juste ! » ou « Faux. », la bonne réponse, l'explication, le rappel, un lien vers Céline et un lien vers le blog.
- La bonne réponse est répartie sur les 4 positions (ordre fixe, identique pour tous).
- Page ceb-ce1d.html : section « Exercices corrigés » (6 exemples lisibles par Google), section « À lire sur le blog » (3 derniers articles parus, thèmes CEB, examens et méthode en priorité, fichier assets/blog-ceb.js), question FAQ en plus, description revue.
- Les exercices sont originaux : à faire relire par Céline.

## V62 — Filtres dans la liste des articles (admin et super admin)

- Au-dessus des colonnes : recherche dans le titre (sans tenir compte des accents), thème, statut (non planifiés = brouillons, programmés, en ligne), mois de mise en ligne, bouton « Effacer les filtres ».
- Nouvelle colonne « Thème ». Compteur : articles affichés et total par statut.
- Le filtre reste en place quand la liste se recharge après une modification.
- Thème « CEB et CE1D » relié à la page ceb-ce1d.html.

## V63 — Le livre est disponible (20 € TVAC)

- Page Livre : « Disponible », prix affiché « 20 € TVAC », bouton « Commander le livre » vers le formulaire de contact (la Boutique de l'espace membre ne contient pas encore le livre), données structurées Book avec l'offre à 20 €.
- Accueil : chiffre clé et bloc du livre mis à jour.

## V64 — Le livre dans la Boutique, remise en main propre ou envoi bpost

- Boutique de l'espace membre : fenêtre de commande (quantité 1 à 20, remise en main propre à Huy gratuite ou envoi bpost à 12,50 € par commande, total affiché). Plus de fenêtres prompt/alert.
- Commande : nouveaux champs prixUnitaire, modeRemise (main / bpost), fraisEnvoi, total et, pour un envoi seulement, adresseLivraison (rue, code postal, localité).
- Admin et super admin : colonnes Remise (avec l'adresse si envoi) et Total dans la liste des commandes.
- Règles : la commande d'un membre est contrôlée (champs permis, statut « en_attente », quantité 1 à 20, mode de remise).
- RGPD : l'adresse n'est demandée que pour un envoi ; elle reste dans la commande. Durée de conservation à fixer (proposition : supprimer l'adresse 3 mois après l'envoi).
- Page Livre : les deux modes de remise et deux boutons (espace membre ou formulaire).

## V65 — Stock de la boutique et suivi des commandes

- Admin et super admin, onglet Boutique : stock modifiable (−1 pour une vente en direct, +1, ou nombre exact puis « Enregistrer »). Le stock ne descend jamais sous 0.
- Stock à 0 : le produit passe « En recommande » ; les membres peuvent toujours commander (message « De nouveaux exemplaires sont commandés »). Produit relié au livre (livreId) : le statut du livre sur la page publique suit (Disponible / En recommande).
- Commandes : statut En attente, Remise en main propre, Envoyée, Annulée. Le stock baisse à la remise ou à l'envoi (quantité réellement retirée gardée dans stockDeduit) et remonte d'autant si la commande est annulée ensuite.
- RGPD : l'adresse d'envoi est effacée 3 mois après l'envoi (champ adresseEffacee), au premier passage d'un admin dans l'onglet Boutique après cette date.
