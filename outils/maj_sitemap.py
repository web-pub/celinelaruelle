# Site de Céline Laruelle — V49
# © 2026 Hélène Laruelle. Tous droits réservés.
# Ajoute au sitemap les articles du blog parus (publiés, date de parution passée).
# Lancé chaque lundi par GitHub Actions (.github/workflows/sitemap-blog.yml).
# Lit la base en lecture publique (articles publiés seulement, comme un visiteur) :
# aucun mot de passe ni clé secrète. Ne touche qu'à sitemap.xml.
import json, sys, urllib.request
from datetime import datetime, timezone

BASE = "https://web-pub.github.io/celinelaruelle/"
# Clé web publique du projet (la même que dans assets/firebase-config.js, pas un secret).
CLE = "AIzaSyBlQocbjltMD6x-JZsRVQoEuYIfqOJmbPU"
URL = ("https://firestore.googleapis.com/v1/projects/celinelaruellecoach/databases/(default)"
       "/documents:runQuery?key=" + CLE)
requete = {"structuredQuery": {
    "from": [{"collectionId": "blog_articles"}],
    "where": {"fieldFilter": {"field": {"fieldPath": "publie"}, "op": "EQUAL", "value": {"booleanValue": True}}},
    "select": {"fields": [{"fieldPath": "datePublication"}, {"fieldPath": "dateCreation"}]}}}
req = urllib.request.Request(URL, data=json.dumps(requete).encode(), headers={"Content-Type": "application/json"})
reponse = json.load(urllib.request.urlopen(req, timeout=30))

maintenant = datetime.now(timezone.utc)
parus = []
for r in reponse:
    d = r.get("document")
    if not d:
        continue
    ident = d["name"].rsplit("/", 1)[1]
    champs = d.get("fields", {})
    date = (champs.get("datePublication") or champs.get("dateCreation") or {}).get("timestampValue")
    quand = datetime.fromisoformat(date.replace("Z", "+00:00")) if date else None
    if quand and quand > maintenant:
        continue  # programmé, pas encore paru
    parus.append((quand.date().isoformat() if quand else maintenant.date().isoformat(), ident))

sm = open("sitemap.xml", encoding="utf-8").read()
ajouts = []
for jour, ident in sorted(parus):
    loc = f"{BASE}article.html?id={ident}"
    if loc not in sm:
        ajouts.append(f"  <url><loc>{loc}</loc><lastmod>{jour}</lastmod>"
                      "<changefreq>monthly</changefreq><priority>0.6</priority></url>\n")
if not ajouts:
    print("Aucun nouvel article à ajouter.")
    sys.exit(0)
sm = sm.replace("</urlset>", "".join(ajouts) + "</urlset>")
open("sitemap.xml", "w", encoding="utf-8").write(sm)
print(f"{len(ajouts)} article(s) ajouté(s) au sitemap.")
