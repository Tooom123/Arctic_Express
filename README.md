# ZERO — every idea has a patient zero

> Arctic Express Hackathon 2026 · main track **Keenable × CREEM**. 🚧 Squelette du 3 décembre, en construction.

ZERO retrouve la toute première page du web qui a dit une idée (preuve datée par **Keenable Time Machine**), rejoue sa contagion comme une épidémie, et détecte les idées qui éclosent cette semaine. Les traces et le radar se paient en crédits **CREEM**. *Prospector*, une IA dont la vie est un wallet CREEM, utilise ZERO pour survivre.

## Démarrage

```bash
cp .env.example .env              # remplir les clés (voir commentaires)
npm install
npm run creem:bootstrap           # sandbox + produits CREEM → valeurs à coller dans .env
npm run dev
```

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — archi, contrats entre modules, flux d'argent, planning
- [docs/QUESTIONS.md](docs/QUESTIONS.md) — questions ouvertes pour les workshops
- [docs/context/](docs/context/) — toute la recherche préparatoire

## Credits

- [Keenable](https://keenable.ai) — Search, Fetch, Time Machine, SELECT
- [CREEM](https://creem.io) — merchant of record, sandbox, checkouts, Customer Credits, webhooks
- [Anthropic Claude](https://anthropic.com) — LLM
- Next.js, React, zod, better-sqlite3, d3, Model Context Protocol SDK
