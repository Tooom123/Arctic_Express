# HINDSIGHT — backtest your AI agent on the web as it was

> Arctic Express Hackathon 2026 · main track **Keenable × CREEM**. 🚧 En construction (nom de travail).

HINDSIGHT est une salle d'entraînement pour agents de prédiction. L'agent part dans le passé avec seulement le web de chaque jour (**Keenable Time Machine**). Il reçoit sa courbe d'argent brute et prouvée, ses tricheries avec le futur et quoi changer. Puis il peut se relancer et s'améliorer tout seul, en payant lui-même ses benchmarks en crédits **CREEM**. Plusieurs benchmarks : Markets, Mini, Prediction Markets, Startups, Trends. Les modèles tournent sur **Verda Inference**.

## Démarrage

```bash
cp .env.example .env              # remplir les clés (voir commentaires)
npm install
npm run creem:bootstrap           # sandbox + produits CREEM → valeurs à coller dans .env
npm run dev
```

## Documentation

- [docs/IDEA.md](docs/IDEA.md) — le produit, la démo, les risques
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — archi, contrats entre modules, API, flux d'argent, planning
- [docs/QUESTIONS.md](docs/QUESTIONS.md) — questions ouvertes pour les workshops
- [docs/context/](docs/context/) — toute la recherche préparatoire

## Credits

- [Keenable](https://keenable.ai) — Search, Fetch, Time Machine, SELECT
- [CREEM](https://creem.io) — merchant of record, sandbox, checkouts, Customer Credits, webhooks
- [Verda](https://verda.com) — Verda Inference (DeepSeek V4.1 Flash, Kimi K3.1 Pro)
- Source des cours journaliers — à préciser
- Next.js, React, zod, better-sqlite3, d3, Model Context Protocol SDK
