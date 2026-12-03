#!/usr/bin/env bash
# HINDSIGHT go / no-go checks (ARCHITECTURE §3.2, §4.2). API calls only, no project code.
# Usage: set -a; source .env; set +a; bash scripts/go-no-go.sh
set -u
K="${KEENABLE_BASE_URL:-https://api.keenable.ai}"

count() {
  python3 -c 'import sys,json
d=json.load(sys.stdin); r=d.get("results",[])
print(len(r),"results,",len({x["url"].split("/")[2] for x in r}),"domains")' 2>/dev/null || echo "error"
}

echo "== Test 1: index coverage per candidate period (pages already captured at the start of each month)"
echo "   Few results = the agent is blind in that period → pick another period (ARCHITECTURE §3.2)."
for q in "Nvidia earnings outlook" "semiconductor stocks this week" "bitcoin price analysis"; do
  for d in "2024-04-01" "2025-01-01" "2025-07-01" "2025-10-01"; do
    printf "%-32s acquired_before %s : " "$q" "$d"
    curl -s "$K/v1/search" -H "X-API-Key: $KEENABLE_API_KEY" -H "Content-Type: application/json" \
      -d "{\"query\":\"$q\",\"acquired_before\":\"$d\",\"max_results\":50}" | count
  done
done

echo "== Test 2: Time Machine enabled?"
curl -s -o /dev/null -w "HTTP %{http_code}\n" "$K/v1/time-machine/versions" \
  -H "X-API-Key: $KEENABLE_API_KEY" -H "Content-Type: application/json" \
  -d '{"url":"https://en.wikipedia.org/wiki/Nvidia","from":"2025-01-01T00:00:00Z","collapse":"day"}'
echo "   200 = OK, set KEENABLE_TIME_MACHINE_ENABLED=true ; 403 = ask Keenable to enable it (fallback mode meanwhile)"

echo "== Test 3: Verda Inference models"
curl -s "${VERDA_BASE_URL:-https://inference.verda.com/v1}/models" -H "Authorization: Bearer ${VERDA_INFERENCE_API_KEY:-}" \
  | python3 -c 'import sys,json; print([m.get("id") for m in json.load(sys.stdin).get("data",[])])' 2>/dev/null || echo "error"

echo "== Test 4: CREEM → npm run creem:bootstrap (creates the sandbox ONCE and prints the values for .env)"
