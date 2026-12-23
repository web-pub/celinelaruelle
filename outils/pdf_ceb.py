# Site de Céline Laruelle — V76 (logo papillon dans l'en-tête et le pied de page)
# © 2026 Hélène Laruelle. Tous droits réservés.
# Génère les PDF de la page CEB et CE1D : 2 plannings (élève + parents) et 4 fiches méthode.
# Usage : python3 outils/pdf_ceb.py <dossier des polices TTF>
# Les polices du site (Jost, Fraunces) sont converties de woff2 en ttf avant l'appel.
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas

POL = sys.argv[1] if len(sys.argv) > 1 else '/tmp/pdf'
for nom, f in [('Jost', 'jost-latin-400-normal'), ('JostM', 'jost-latin-500-normal'),
               ('Fraunces', 'fraunces-latin-500-normal'), ('FrauncesB', 'fraunces-latin-700-normal')]:
    pdfmetrics.registerFont(TTFont(nom, f'{POL}/{f}.ttf'))

ACCENT = HexColor('#B4482A'); MIEL = HexColor('#E3A72F'); CREME = HexColor('#F6EEE1')
BRUN = HexColor('#2B2622'); TAUPE = HexColor('#6E645B'); TRAIT = HexColor('#EAE0CF')
W, H = A4; M = 42

def logo(c, cx, cy, d):
    """Logo de Céline (papillon crème sur rond terracotta), dessiné en vectoriel comme assets/favicon.svg."""
    k = d / 64
    c.saveState(); c.translate(cx - d / 2, cy + d / 2); c.scale(k, -k)
    c.setFillColor(ACCENT); c.circle(32, 32, 31, stroke=0, fill=1)
    c.translate(9, 14); c.scale(.21, .21)
    c.setStrokeColor(HexColor('#F7F0E4')); c.setLineWidth(13); c.setLineCap(1); c.setLineJoin(1)
    for pts in ([(110, 60), (90, 20, 40, 15, 30, 45), (22, 68, 55, 78, 80, 68), (60, 85, 30, 110, 45, 130), (58, 148, 90, 130, 100, 100)],
                [(110, 60), (130, 20, 180, 15, 190, 45), (198, 68, 165, 78, 140, 68), (160, 85, 190, 110, 175, 130), (162, 148, 130, 130, 120, 100)]):
        p = c.beginPath(); p.moveTo(*pts[0])
        for q in pts[1:]: p.curveTo(*q)
        c.drawPath(p, stroke=1, fill=0)
    p = c.beginPath(); p.moveTo(110, 60); p.lineTo(100, 100); c.drawPath(p, stroke=1, fill=0)
    c.restoreState()

def entete(c, titre, sous):
    c.setFillColor(CREME); c.rect(0, H - 118, W, 118, stroke=0, fill=1)
    logo(c, W - 70, H - 58, 68)  # V76 : le logo papillon remplace le rond jaune
    c.setFillColor(ACCENT); c.setFont('JostM', 9); c.drawString(M, H - 40, 'CÉLINE LARUELLE · COACH SCOLAIRE À HUY')
    c.setFillColor(BRUN); c.setFont('FrauncesB', 22); c.drawString(M, H - 70, titre)
    c.setFont('Jost', 11); c.setFillColor(TAUPE); c.drawString(M, H - 92, sous)

def pied(c):
    c.setFillColor(ACCENT); c.rect(0, 0, W, 46, stroke=0, fill=1)
    c.setFillColor(white); c.circle(M + 11, 23, 12.5, stroke=0, fill=1); logo(c, M + 11, 23, 23)
    c.setFillColor(white); c.setFont('JostM', 10.5)
    c.drawString(M + 32, 18, "Besoin d'aide ? Contactez Céline : web-pub.github.io/celinelaruelle/contact.html")
    c.setFont('Jost', 8); c.drawRightString(W - M, 18, '© 2026 Céline Laruelle')

def para(c, txt, x, y, larg, police='Jost', taille=10.5, couleur=BRUN, inter=1.38):
    c.setFont(police, taille); c.setFillColor(couleur)
    for ligne in simpleSplit(txt, police, taille, larg):
        c.drawString(x, y, ligne); y -= taille * inter
    return y

def case(c, x, y):
    c.setStrokeColor(TAUPE); c.setLineWidth(.8); c.rect(x, y - 1, 9, 9, stroke=1, fill=0)

def planning(fichier, titre, semaines, conseils_parents, rappel):
    c = canvas.Canvas(fichier, pagesize=A4)
    c.setTitle(titre); c.setAuthor('Céline Laruelle')
    # Page élève
    entete(c, titre, "Ma page : six semaines pour me préparer, une semaine à la fois.")
    y = H - 140
    for i, (dates, theme, taches) in enumerate(semaines, 1):
        haut = 84
        c.setFillColor(white); c.setStrokeColor(TRAIT); c.roundRect(M, y - haut, W - 2 * M, haut, 8, stroke=1, fill=1)
        c.setFillColor(ACCENT); c.roundRect(M, y - haut, 6, haut, 3, stroke=0, fill=1)
        c.setFillColor(ACCENT); c.setFont('JostM', 9); c.drawString(M + 18, y - 16, f'SEMAINE {i} · {dates}')
        c.setFillColor(BRUN); c.setFont('FrauncesB', 12.5); c.drawString(M + 18, y - 33, theme)
        yy = y - 50
        for t in taches:
            case(c, M + 18, yy); para(c, t, M + 34, yy, W - 2 * M - 50, taille=9.5)
            yy -= 13
        y -= haut + 9
    para(c, rappel, M, y - 4, W - 2 * M, taille=9, couleur=TAUPE)
    pied(c); c.showPage()
    # Page parents
    entete(c, titre, "La page des parents : comment accompagner sans prendre la place.")
    y = H - 146
    for t, txt in conseils_parents:
        c.setFillColor(ACCENT); c.circle(M + 5, y + 3, 4, stroke=0, fill=1)
        c.setFillColor(BRUN); c.setFont('FrauncesB', 12.5); c.drawString(M + 18, y, t)
        y = para(c, txt, M + 18, y - 17, W - 2 * M - 18, taille=10.2) - 12
    pied(c); c.save()

TACHES = ['3 séances de 30 à 45 minutes, inscrites dans mon agenda',
          'Le défi du jour fait (page CEB et CE1D du site)',
          "Mes erreurs notées dans mon carnet, avec la bonne méthode"]

planning('assets/planning-ceb-2027.pdf', 'Mon planning CEB 2027', [
    ('10 au 16 mai', 'Faire le point', ["Refaire un ancien CEB matière par matière, pas tout d'un coup"] + TACHES[1:2] + ["Lister ce qui est facile, fragile ou à revoir"]),
    ('17 au 23 mai', 'Mathématiques : nombres, fractions, conversions', TACHES),
    ('24 au 30 mai', 'Français : lire, comprendre les consignes, conjuguer', TACHES),
    ('31 mai au 6 juin', 'Sciences, histoire et géographie : documents, cartes, lignes du temps', TACHES),
    ('7 au 13 juin', 'Tout mélanger et faire une matinée d\'entraînement', ['Une matinée en conditions réelles, avec un minuteur'] + TACHES[1:]),
    ('14 au 20 juin', 'Revoir mes erreurs et dormir', ['Relire mon carnet d\'erreurs et mes fiches, pas de nouvelle matière', 'Préparer mon matériel la veille', 'Me coucher à une heure normale']),
], [
    ('Faire le point ensemble', "La première semaine, regardez avec votre enfant ce qui est acquis, fragile ou à revoir. Appuyez-vous sur ses bulletins, ses copies et l'avis de son enseignant."),
    ('Des séances courtes et régulières', "Trois séances de 30 à 45 minutes par semaine valent mieux qu'un après-midi entier le dimanche. Notez-les dans l'agenda familial, comme une activité."),
    ('Corriger les erreurs, pas seulement les compter', "Après un exercice, demandez-lui d'expliquer son erreur et la bonne méthode. Le carnet d'erreurs devient sa fiche de révision de la dernière semaine."),
    ('Une matinée d\'entraînement', "Vers le 10 juin, proposez une matinée en conditions proches de l'épreuve : à table, avec un minuteur, sans téléphone. Puis corrigez ensemble."),
    ('Protéger le sommeil et les loisirs', "Les dernières semaines, gardez des heures de coucher normales et une activité qu'il aime. Un enfant reposé montre mieux ce qu'il sait."),
    ('Les dates à retenir', "Épreuves du CEB 2027 : lundi 21, mardi 22, jeudi 24 et vendredi 25 juin, le matin. Pour réussir : au moins 50 % dans chaque discipline et 60 % de moyenne (source : enseignement.be)."),
], "Vacances de printemps : du 26 avril au 9 mai 2027. Elles peuvent servir à faire le point avant de commencer ce planning.")

planning('assets/planning-ce1d-2027.pdf', 'Mon planning CE1D 2027', [
    ('10 au 16 mai', 'Faire le point', ["Refaire un ancien CE1D matière par matière, pas tout d'un coup"] + TACHES[1:2] + ["Lister ce qui est facile, fragile ou à revoir"]),
    ('17 au 23 mai', 'Mathématiques : relatifs, puissances, équations, géométrie', TACHES),
    ('24 au 30 mai', 'Français : lecture, écriture, grammaire', TACHES),
    ('31 mai au 6 juin', 'Sciences et langues modernes : vocabulaire, écoute, oral', TACHES),
    ('7 au 13 juin', 'Une épreuve d\'entraînement par matière', ['Une matière par jour, en temps limité'] + TACHES[1:]),
    ('14 au 17 juin', 'Revoir mes erreurs, parler en langue, dormir', ['Relire mon carnet d\'erreurs et mes fiches', "M'entraîner à l'oral de langues à voix haute", 'Me coucher à une heure normale']),
], [
    ('Faire le point ensemble', "La première semaine, regardez avec votre adolescent ce qui est acquis, fragile ou à revoir. Laissez-le proposer son propre classement, puis complétez."),
    ('Le laisser piloter', "À 13 ou 14 ans, il peut construire son planning. Votre rôle : vérifier qu'il est réaliste et prévoir un point de cinq minutes chaque dimanche."),
    ('Combiner avec les examens de l\'école', "Le CE1D tombe en même temps que les examens de juin de l'école. Demandez le calendrier de l'école et ajustez les semaines du planning."),
    ('L\'oral de langues', "L'épreuve de langues modernes comprend une partie orale entre le 18 et le 24 juin. Proposez-lui de parler quelques minutes en néerlandais ou en anglais pendant le repas."),
    ('Protéger le sommeil', "Les écrans tard le soir réduisent le sommeil. Les dernières semaines, convenez ensemble d'une heure où le téléphone quitte la chambre."),
    ('Les dates à retenir', "CE1D 2027 : langues modernes (écrit) le vendredi 18 juin, mathématiques le lundi 21, français le mardi 22, sciences le mercredi 23 juin. Pour réussir : au moins 60 % à chaque épreuve (source : enseignement.be)."),
], "Vacances de printemps : du 26 avril au 9 mai 2027. Elles peuvent servir à faire le point avant de commencer ce planning.")

def fiche(fichier, titre, sous, blocs):
    c = canvas.Canvas(fichier, pagesize=A4); c.setTitle(titre); c.setAuthor('Céline Laruelle')
    entete(c, titre, sous)
    y = H - 146
    for t, lignes in blocs:
        c.setFillColor(ACCENT); c.setFont('FrauncesB', 13); c.drawString(M, y, t); y -= 18
        for l in lignes:
            if l.startswith('- '):
                c.setFillColor(MIEL); c.circle(M + 6, y + 3.5, 2.6, stroke=0, fill=1)
                y = para(c, l[2:], M + 16, y, W - 2 * M - 16, taille=10.2) - 3
            elif l.startswith('[] '):
                case(c, M + 2, y); y = para(c, l[3:], M + 18, y, W - 2 * M - 18, taille=10.2) - 3
            else:
                y = para(c, l, M, y, W - 2 * M, taille=10.2) - 3
        y -= 10
    pied(c); c.save()

fiche('assets/fiche-consignes.pdf', 'Comprendre les consignes', 'Le verbe de la consigne dit exactement ce que le correcteur attend.', [
    ('Les verbes à reconnaître', [
        '- Citer, nommer : donner la réponse, sans explication.',
        '- Décrire : dire ce que l\'on voit, sans donner son avis.',
        '- Expliquer : dire comment ou pourquoi, avec ses mots.',
        '- Justifier : donner la réponse ET la preuve (un mot du texte, un calcul, un élément du document).',
        '- Comparer : dire ce qui est pareil et ce qui est différent.',
        '- Calculer : écrire le calcul, le résultat et l\'unité.']),
    ('La méthode en trois gestes', [
        '- J\'entoure le verbe de la consigne.',
        '- Je souligne ce qu\'on me demande de traiter (un document, une ligne, une partie).',
        '- Je relis ma réponse : est-ce que j\'ai fait ce que le verbe demandait ?']),
    ('Exemple corrigé', [
        'Consigne : « Justifie pourquoi ce paysage est rural. »',
        'Réponse incomplète : « Il est rural. » La preuve manque.',
        'Réponse complète : « Ce paysage est rural, car on voit surtout des champs, une ferme et peu de maisons. »']),
    ('À toi', [
        '[] « Cite deux fleuves de Belgique. » Que dois-tu faire ? Une explication est-elle attendue ?',
        '[] « Compare ces deux graphiques. » Que dois-tu chercher ?',
        'Réponses : 1. Donner deux noms (par exemple la Meuse et l\'Escaut), sans explication. 2. Ce qui est pareil et ce qui est différent.']),
])

fiche('assets/fiche-conversions.pdf', 'Les conversions d\'unités', 'Avant de calculer, on exprime toutes les mesures dans la même unité.', [
    ('Le tableau à connaître', [
        '- Longueurs : km, hm, dam, m, dm, cm, mm. Chaque colonne vaut 10 fois la suivante.',
        '- Masses : kg, hg, dag, g, dg, cg, mg. 1 kg = 1 000 g.',
        '- Capacités : kL, hL, daL, L, dL, cL, mL. 1 L = 1 000 mL.',
        '- Le temps ne suit pas ce tableau : 1 h = 60 min et 1 min = 60 s.']),
    ('La méthode', [
        '- Je repère les unités de l\'énoncé.',
        '- Je choisis une seule unité, souvent la plus petite, pour éviter les virgules.',
        '- Je convertis, je calcule, puis j\'écris le résultat avec son unité.']),
    ('Exemple corrigé', [
        'Une classe marche 1,2 km le matin et 850 m l\'après-midi. Distance totale ?',
        '1,2 km = 1 200 m. Puis 1 200 + 850 = 2 050 m, soit 2,05 km.',
        'Piège : additionner 1,2 et 850 sans convertir donne 851,2, ce qui ne veut rien dire.']),
    ('À toi', [
        '[] 3,5 kg = ........ g',
        '[] 2 L - 750 mL = ........ L',
        '[] 1 h 45 min + 30 min = ........',
        'Réponses : 3 500 g ; 1,25 L ; 2 h 15 min.']),
])

fiche('assets/fiche-graphiques.pdf', 'Lire un graphique', 'Avant de répondre, on lit le graphique comme un texte : du titre aux unités.', [
    ('Les quatre questions à se poser', [
        '- Le titre : de quoi parle ce graphique ?',
        '- L\'axe horizontal : qu\'est-ce qui change (les mois, les années, les catégories) ?',
        '- L\'axe vertical : qu\'est-ce qu\'on mesure, et dans quelle unité ?',
        '- La légende et la source : que représente chaque couleur ? D\'où viennent les données ?']),
    ('Décrire une tendance', [
        '- Ça augmente, ça diminue, ça reste stable, ou ça change de sens.',
        '- Je donne toujours deux valeurs avec leur unité pour prouver ce que je dis.']),
    ('Exemple corrigé', [
        'Un graphique montre la température moyenne à Huy : 3 °C en janvier, 18 °C en juillet.',
        'Phrase attendue : « La température augmente de janvier à juillet : elle passe de 3 °C à 18 °C. »',
        'Piège : oublier l\'unité, ou lire la valeur sur le mauvais axe.']),
    ('À toi', [
        '[] Sur un graphique de tes notes de l\'année, écris une phrase qui décrit la tendance avec deux valeurs.',
        '[] Retrouve dans un ancien CE1D ou CEB une question avec un graphique, et réponds avec la méthode.']),
])

fiche('assets/fiche-carte-mentale.pdf', 'La carte mentale', 'Un chapitre résumé sur une seule page, que l\'on peut redessiner de mémoire.', [
    ('Comment la construire', [
        '- Au centre : le titre du chapitre, entouré.',
        '- Autour : 3 à 6 branches, une par grande idée.',
        '- Sur chaque branche : des mots-clés, pas des phrases. Un dessin ou une couleur si cela aide.',
        '- Une branche « Pièges » pour les erreurs que tu fais souvent.']),
    ('Comment l\'utiliser pour étudier', [
        '- Je la regarde deux minutes, puis je la cache.',
        '- Je la redessine sur une feuille blanche, de mémoire.',
        '- Je compare et je complète en couleur ce que j\'avais oublié. Je recommence deux jours plus tard.']),
    ('Exemple', [
        'Centre : « Les états de l\'eau ».',
        'Branches : solide (glace, 0 °C) ; liquide ; gazeux (vapeur, 100 °C) ; les changements (fusion, vaporisation, condensation, solidification) ; pièges (la vapeur ne se voit pas, la buée est de l\'eau liquide).']),
    ('À toi', [
        '[] Choisis un chapitre de sciences ou d\'histoire et fais sa carte mentale en 15 minutes.',
        '[] Le lendemain, redessine-la de mémoire et compte ce qui manque.']),
])
print('PDF générés')
