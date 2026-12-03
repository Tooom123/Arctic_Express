#!/usr/bin/env bash
# Tests GO / NO-GO de 09:30 (docs/context/Ideas_Tom.md §5.3). Appels API uniquement, aucun code projet.
# Usage : set -a; source .env; set +a; bash scripts/go-no-go.sh
set -u
K="${KEENABLE_BASE_URL:-https://api.keenable.ai}"

echo "== Test 1 : profondeur de l'index — \"vibe coding\" par fenêtre (jan → avr 2025)"
for w in "2025-01-01 2025-02-01" "2025-02-01 2025-03-01" "2025-03-01 2025-04-01" "2025-04-01 2025-05-01"; do
  set -- $w
  printf "%s → %s : " "$1" "$2"
  curl -s "$K/v1/search" -H "X-API-Key: $KEENABLE_API_KEY" -H "Content-Type: application/json" \
    -d "{\"query\":\"\\\"vibe coding\\\" OR \\\"vibe-coding\\\" OR vibecoding\",\"published_after\":\"$1\",\"published_before\":\"$2\",\"max_results\":50}" \
    | python3 -c 'import sys,json; d=json.load(sys.stdin); r=d.get("results",[]); print(len(r),"résultats,", len({x["url"].split("/")[2] for x in r}),"domaines, plus ancien:", min([x.get("published_at") or "?" for x in r] or ["-"]))' 2>/dev/null || echo "erreur"
done

echo "== Test 2 : Time Machine activé ?"
curl -s -o /dev/null -w "HTTP %{http_code}\n" "$K/v1/time-machine/versions" \
  -H "X-API-Key: $KEENABLE_API_KEY" -H "Content-Type: application/json" \
  -d '{"url":"https://en.wikipedia.org/wiki/Vibe_coding","from":"2025-01-01T00:00:00Z","collapse":"day"}'
echo "   200 = OK ; 403 = écrire à support@keenable.ai avec le request_id"

echo "== Test 3 : CREEM → npm run creem:bootstrap (crée la sandbox UNE fois et affiche les valeurs pour .env)"
