#!/bin/bash
# Track SOURCES: turns every finished per-trend run into new shards, finishes them (typing v2, Flash re-check, README),
# refreshes "## SOURCES status" in docs/TRACKS.md, validates with loadTrendSources(), then commits and pushes.
#   scripts/sources-push.sh
set -eu
cd "$(dirname "$0")/.."
new=()
for b in time-2024-domains time-2023 time-2025; do
  [ -d ".sources-runs/$b" ] || continue
  s=$(python3 scripts/sources-merge.py ".sources-runs/$b" "$b")
  [ -n "$s" ] && new+=("$s")
done
[ ${#new[@]} -eq 0 ] && { echo "no new trend"; exit 0; }
npx tsx --env-file-if-exists=.env scripts/sources-finish.ts --rpm 8 "${new[@]}"
python3 scripts/sources-status.py > /dev/null
npx tsx -e 'import { loadTrendSources } from "./src/bench/trend-sources-data"; const r = loadTrendSources(); console.log(`loader ok: ${r.trends.length} trends, ${r.places.length} places`)'
if npx tsc --noEmit 2>&1 | grep -q "^scripts/sources\|^src/bench"; then echo "tsc errors in SOURCES files"; exit 1; fi
summary=$(grep -m1 "trends\*\* (" docs/TRACKS.md | sed 's/^- //; s/\*\*//g; s/ in [0-9]* shards.*//')
git add data/benchmarks/trend-sources/shards data/benchmarks/trend-sources/candidates docs/TRACKS.md scripts/sources-*
git commit -q -m "SOURCES: shards $(basename -a "${new[@]}" | tr '\n' ' ')— total $summary

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git pull --rebase -q && git push -q && git log --oneline -1
