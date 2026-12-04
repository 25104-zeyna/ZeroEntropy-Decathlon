# Caméléon — la page qui comprend le produit et la personne

ZeroEntropy · Nuit de l'Info 2026 · Défi Decathlon « La Description Produit Caméléon »

HTML5, CSS3 et JavaScript natif. Aucun framework, aucune étape de build, aucune dépendance.

## Lancer en local

Les modules JavaScript ne fonctionnent pas en `file://` : il faut un petit serveur.

```bash
python -m http.server 8000
# puis ouvrir http://localhost:8000
```

Ou bien : extension VS Code « Live Server » → clic droit sur `index.html` → *Open with Live Server*.

## Tests

```bash
# Tests unitaires (validation, moteur ADN, routeur, logique des modules)
node --test tests/validate.test.mjs tests/engine.test.mjs

# Test navigateur réel (Edge headless) : serveur lancé sur le port 8765
python -m http.server 8765        # dans un autre terminal
node tests/browser-smoke.mjs      # BROWSER="chemin/vers/chrome.exe" pour Chrome
```

## Comment la page s'adapte (moteur ADN)

Chaque produit a un **ADN** (`dna`) : complexité 1–5, type d'achat, taille critique, réparable, seconde vie, usages.
Le moteur (`js/core/engine.js`) lit l'ADN et produit un **plan de page** :

- **thème + mise en page** selon la complexité (≤ 2 : `simple`/`compact` · 3 : `balanced` · ≥ 4 : `technical`/`layered`) ;
- **modules** : chacun déclare s'il est pertinent pour cet ADN (`relevance`) et si les données existent (`canRender`) ;
- **raisons** : chaque choix est justifié en français (affichage prévu dans « Pourquoi je vois ça ? »).

Le moteur ne lit jamais le nom de la catégorie : un nouveau produit = un fichier JSON, sans code.
Pour ajouter un module : créer `js/modules/monModule.js` et l'importer dans `js/modules/registry.js`.

Pages utiles : `#/p/<id-produit>` · `#/status` (diagnostic des données).

## Données

> ⚠ Les produits actuels sont des **données d'exemple** créées par l'équipe (`"source": "illustrative"`).
> Ce ne sont pas des données officielles Decathlon. L'interface l'indique toujours avec un badge.

Remplacer par des données officielles :
1. Déposer les fichiers dans `data/products/`.
2. Les déclarer dans `data/catalog.json` (`id` + `file`).
3. Mettre `"source": "official"` dans chaque fichier.
4. Si le format officiel diffère, adapter uniquement `normalizeProduct()` dans `js/core/data.js`.

Champs obligatoires d'un produit : `id`, `name`, `category`, `source`, `dna.complexity` (1 à 5).
Un produit invalide est ignoré avec un message d'erreur, sans casser la page.

## Structure

| Dossier | Rôle |
|---|---|
| `css/tokens.css` | Toutes les valeurs visuelles + thèmes (`simple`, `technical`, contraste élevé) |
| `css/base.css` | Reset, typographie, focus visible, utilitaires d'accessibilité |
| `js/core/validate.js` | Validation pure des données (erreurs bloquantes / avertissements) |
| `js/core/data.js` | Chargement, validation, cache ; ne plante jamais l'interface |
| `js/core/i18n.js` | Textes d'interface (`t()`) et textes produit localisés (`loc()`) |
| `data/` | Catalogue et fiches produit |
| `i18n/` | Traductions (français par défaut) |
