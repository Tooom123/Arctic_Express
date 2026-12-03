#!/bin/bash
# Track SOURCES: same as scripts/sources-lane.sh, but walks the candidates in reverse order and skips any trend another
# lane has started (its log exists), so two lanes can share one candidates file. Verda capped at 5 rpm per lane.
#   scripts/sources-lane-rev.sh <candidates.json> <year> <runs-dir>
set -u
cd "$(dirname "$0")/.."
cands=$1; year=$2; runs=$3
mkdir -p "$runs"
for id in $(python3 -c "import json,sys; print(' '.join(c['id'] for c in json.load(open(sys.argv[1]))[::-1]))" "$cands"); do
  [ -f "$runs/$id/trends.json" ] && continue
  [ -f "$runs/$id.log" ] && continue
  for attempt in 1 2 3; do
    KEENABLE_MAX_RPS=1 npx tsx --env-file-if-exists=.env scripts/sources-build.ts --rpm 5 --year "$year" --only "$id" \
      --candidates "$cands" --out-dir "$runs/$id" > "$runs/$id.log" 2>&1 && [ -f "$runs/$id/trends.json" ] && break
    echo "$id attempt $attempt failed: $(grep -m1 -i 'error' "$runs/$id.log")"
    sleep $((20 * attempt))
  done
  grep -h " ref \|^cost" "$runs/$id.log"
done
echo "lane done: $cands"
