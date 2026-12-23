# Site de Céline Laruelle — V49
# © 2026 Hélène Laruelle. Tous droits réservés.
# Contrôle « en dur » lancé par GitHub Actions à chaque publication
# (.github/workflows/controle-site.yml). Échec = croix rouge sur GitHub.
# 1. Images : toute image affichée par le site est en WebP. Exceptions : favicons,
#    icônes d'application, logo PNG et images de partage (og:image, données Google).
# 2. Tout fichier d'image cité dans le code existe.
# 3. Chaque photo JPG des articles (scripts/photos-blog.json) a sa version WebP.
# 4. Aucun émoji dans le code (règle d'Hélène).
import glob, json, os, re, sys

EXCEPTIONS = {'favicon-32.png', 'apple-touch-icon.png', 'icone-192.png', 'icone-512.png',
              'logo-celine.png', 'og-image.jpg', 'celine-photo.jpg'}
erreurs = []
textes = [p for p in glob.glob('*.html') + glob.glob('assets/*.js') + glob.glob('assets/*.css')
          if 'xlsx' not in p and not os.path.basename(p).startswith('google')]
for p in textes:
    s = open(p, encoding='utf-8').read()
    for m in re.finditer(r'assets/([0-9A-Za-z_.-]+\.(jpe?g|png|webp|gif|svg))', s):
        nom = m.group(1)
        if nom.lower().endswith(('.jpg', '.jpeg', '.png', '.gif')) and nom not in EXCEPTIONS:
            erreurs.append(f'{p} : {nom} doit être en WebP')
        if not os.path.exists('assets/' + nom) and 'mon-image' not in nom:
            erreurs.append(f'{p} : fichier introuvable assets/{nom}')
    if re.search('[\U0001F300-\U0001FAFF\u2600-\u27BF]', re.sub(r'/\*.*?\*/', '', s, flags=re.S)):
        erreurs.append(f'{p} : émoji trouvé dans le code')
photos = json.load(open('scripts/photos-blog.json', encoding='utf-8'))['photos']
for ph in photos:
    f = ph['fichier']
    if os.path.exists(f) and not os.path.exists(re.sub(r'\.jpe?g$', '.webp', f)):
        erreurs.append(f'{f} : version WebP absente')
# Logo HL d'Hélène (lien vers hexelya.web.app) obligatoire sur toutes les pages publiques — règle « en dur ».
PAGES_PRIVEES = {'admin.html', 'super.html', 'membre.html', 'espace-membre.html', 'corps-mail-invitation.html'}
for p in sorted(glob.glob('*.html') + glob.glob('blog/*.html')):
    nom = os.path.basename(p)
    if nom in PAGES_PRIVEES or nom.startswith('google'):
        continue
    s = open(p, encoding='utf-8').read()
    if not re.search(r'<a href="https://hexelya\.web\.app/index\.html"[^>]*>\s*<img[^>]*(badge-hl|badge-helene)', s):
        erreurs.append(f'{p} : logo HL (lien Hexelya) absent de cette page publique')
if erreurs:
    print('\n'.join(sorted(set(erreurs))))
    sys.exit(1)
print('Contrôle du site : OK')
