#!/usr/bin/env python3
"""Découpe les planches d'images générées (fond blanc, ombre douce) en sprites transparents pour Îlusine.

    python3 -I outils/decouper.py planche.png sortie/ nom1 nom2 ... [--taille 256] [--seuil 212]

Les objets sont repérés par composantes (tout ce qui est moins clair que `seuil` sur au moins un canal), numérotés par rangées puis de gauche
à droite : la liste de noms suit cet ordre. Le gris pâle de l'ombre douce est donc écarté avec le fond. Un nom « - » ignore un objet.
Besoins : Python 3, Pillow, numpy, scipy.
"""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

args = [a for a in sys.argv[1:]]
def opt(n, d):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return type(d)(v)
    return d
taille = opt('--taille', 256); seuil = opt('--seuil', 212); aire_min = opt('--aire-min', 1500)
src, sortie, noms = args[0], args[1], args[2:]
os.makedirs(sortie, exist_ok=True)
im = Image.open(src).convert('RGB'); a = np.asarray(im)
objet = a.min(axis=2) < seuil
objet = ndi.binary_closing(objet, iterations=3)
lab, n = ndi.label(objet)
objs = ndi.find_objects(lab)
liste = []
for i, sl in enumerate(objs, 1):
    aire = int((lab[sl] == i).sum())
    if aire >= aire_min: liste.append((i, sl, aire))
# rangées : on regroupe par centre vertical
liste.sort(key=lambda t: (t[1][0].start + t[1][0].stop) / 2)
rangees = []
for t in liste:
    cy = (t[1][0].start + t[1][0].stop) / 2
    if rangees and abs(cy - rangees[-1][0]) < 0.5 * (t[1][0].stop - t[1][0].start): rangees[-1][1].append(t)
    else: rangees.append([cy, [t]])
ordre = [t for _, r in rangees for t in sorted(r, key=lambda t: t[1][1].start)]
print(len(ordre), 'objets trouvés', 'pour', len(noms), 'noms')
index = {}
for k, (i, sl, aire) in enumerate(ordre):
    nom = noms[k] if k < len(noms) else 'objet-%02d' % k
    print(k, nom, 'bbox x%d y%d %dx%d' % (sl[1].start, sl[0].start, sl[1].stop - sl[1].start, sl[0].stop - sl[0].start))
    if nom == '-': continue
    m = ndi.binary_fill_holes(lab == i)
    # Bord propre : le contour garde la couleur de l'intérieur (pas de liseré blanc du fond), le masque est rogné de 2 px.
    coeur = ndi.binary_erosion(m, iterations=5)
    masque = ndi.binary_erosion(m, iterations=2)
    idx = ndi.distance_transform_edt(~coeur, return_distances=False, return_indices=True)
    rgb = a[idx[0], idx[1]]
    alpha = Image.fromarray((masque * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
    rgba = Image.fromarray(rgb).convert('RGBA'); rgba.putalpha(alpha)
    c = rgba.crop((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))
    c = c.crop(c.getchannel('A').getbbox())
    f = taille / max(c.size)
    if f < 1: c = c.resize((max(1, round(c.width * f)), max(1, round(c.height * f))), Image.LANCZOS)
    c.save(os.path.join(sortie, nom + '.webp'), quality=88, method=6)
    index[nom] = [c.width, c.height]
json.dump(index, open(os.path.join(sortie, 'index.json'), 'w'), indent=1)
