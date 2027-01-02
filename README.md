# Labyrinthe 3D

Petit jeu d’adresse 3D à la première personne réalisé en HTML, CSS et JavaScript, sans dépendance.

## Jouer

Ouvre `index.html` dans un navigateur, ou sers le dossier avec :

```bash
python3 -m http.server 8000
```

Puis visite `http://localhost:8000`.

Ramasse les trois cristaux pour déverrouiller la sortie verte. Le plan indique leur position et celle de ta sortie.

- `W` / `S` ou flèches haut / bas : avancer ou reculer
- `A` / `D` : se strafer
- `Q` / `E` ou flèches gauche / droite : tourner
- Souris ou tactile : regarder autour de soi
- `P` ou `Échap` : pause

Des boutons tactiles sont disponibles sur mobile.

## Tests

```bash
node --test tests/game.test.js
```
