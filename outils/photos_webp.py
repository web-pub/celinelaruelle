# Site de Céline Laruelle — V49
# Crée la version WebP de chaque photo d'article (assets/photo-*.jpg) qui n'en a pas.
# Le site affiche le WebP ; le JPG sert au partage sur les réseaux sociaux.
import glob, os
from PIL import Image
for f in glob.glob('assets/photo-*.jpg'):
    w = f[:-4] + '.webp'
    if not os.path.exists(w):
        Image.open(f).convert('RGB').save(w, 'WEBP', quality=80, method=6)
        print('WebP créé :', w)
