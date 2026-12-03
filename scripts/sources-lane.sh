#!/bin/bash
# Track SOURCES: builds one candidates file trend by trend (one builder run per trend, through the cost meter), so a
# Wikimedia/Keenable failure loses one trend, not a batch. Outputs go to <runs-dir>/<id>/; scripts/sources-merge.py
# turns them into shards. Trends already built are skipped; a failed trend is retried up to 3 times.
#   scripts/sources-lane.sh <candidates.json> <year> <runs-dir>
set -u
cd "$(dirname "$0")/.."
cands=$1; year=$2; runs=$3
mkdir -p "$runs"
for id in $(python3 -c "import json,sys; print(' '.join(c['id'] for c in json.load(open(sys.argv[1]))))" "$cands"); do
  [ -f "$runs/$id/trends.json" ] && continue
  for attempt in 1 2 3; do
    KEENABLE_MAX_RPS=1 npx tsx --env-file-if-exists=.env scripts/sources-build.ts --rpm 10 --year "$year" --only "$id" \
      --candidates "$cands" --out-dir "$runs/$id" > "$runs/$id.log" 2>&1 && [ -f "$runs/$id/trends.json" ] && break
    echo "$id attempt $attempt failed: $(grep -m1 -i 'error' "$runs/$id.log")"
    sleep $((20 * attempt))
  done
  grep -h " ref \|^cost" "$runs/$id.log"
done
echo "lane done: $cands"
