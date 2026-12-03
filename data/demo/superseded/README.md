# Superseded runs (kept for traceability, not results)

- `run_20261203_e99d396d` (mini dev, demo v1, deepseek-4-1-flash-1017, 2026-12-03 ~11:44Z): raw +4.20%, proven +1.27%, 3 "cheated".
  Recorded with the proof checker as it was before TIME commit c9d414a ("first-seen only checks proper names — fixes a live
  false accusation"). The 3 accusations were false positives of the first-seen check on common phrases ("Zacks mean
  recommendation", "14A anchor customer"). The same agent run (identical decisions, from the LLM cache) re-scored by the
  fixed checker is `data/demo/runs/run_20261203_0267cf38`: proven +4.20%, 0 cheated.
