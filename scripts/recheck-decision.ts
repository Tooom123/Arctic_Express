/** TIME debug: re-run the proof checker on one recorded decision. Usage: tsx scripts/recheck-decision.ts <decisionId> */
import { database } from "../src/lib/cache";
import { checkDecision } from "../src/sandbox/proofs";
const id = process.argv[2];
const row = database().prepare("SELECT payload FROM decisions WHERE id=?").get(id) as { payload: string } | undefined;
if (!row) throw new Error("unknown decision " + id);
for (const c of await checkDecision(JSON.parse(row.payload))) console.log(c.status, "|", c.detail, "|", c.url);
