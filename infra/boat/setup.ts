/**
 * Builds the boat worker image (owner: track SHOW). ARCHITECTURE §16.3. One command:
 *
 *   npm run boat:setup                       # uses APP_URL and VERDA_BASE_URL from .env
 *   npm run boat:setup -- --app-url https://<tunnel>   # override APP_URL for the isolation check
 *
 * 1. creates a base sandbox (no account secrets: noEnv), outbound open for the install;
 * 2. Node: the image ships Node 24 (engines >= 22 is satisfied); prints the version;
 * 3. puts this repo at a pinned commit in ~/hindsight: `git clone` of the public repo, or, if GitHub refuses
 *    (private repo), an upload of `git archive <commit>` (same bytes, same commit);
 * 4. npm ci;
 * 5. applies the native outbound network policy: allow = hosts of APP_URL and VERDA_BASE_URL only, then checks
 *    from inside: google.com must fail; APP_URL/api/health must answer (when APP_URL is public);
 * 6. saves a saved snapshot `hindsight-worker-<sha7>` and prints BOAT_BASE_SNAPSHOT_ID;
 * 7. deletes the base sandbox (the saved snapshot stays), even on error.
 */
import { execSync } from "node:child_process";
import { BoatClient, hostsOf, workerNetworkPolicy } from "../../src/exec/boat-api";

const arg = (k: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const log = (...a: unknown[]) => console.log(`[boat:setup ${new Date().toISOString().slice(11, 19)}]`, ...a);

const appUrl = arg("app-url") ?? process.env.APP_URL ?? "";
const verdaUrl = process.env.VERDA_BASE_URL || "https://inference.verda.com/v1";
const commit = arg("commit") ?? execSync("git rev-parse origin/main").toString().trim();
const remote = execSync("git remote get-url origin").toString().trim().replace(/^git@github\.com:/, "https://github.com/");
const name = arg("name") ?? `hindsight-worker-${commit.slice(0, 7)}`;
const keep = process.argv.includes("--keep");

async function main() {
  const b = new BoatClient(process.env.BOAT_API_KEY ?? "", process.env.BOAT_BASE_URL || undefined);
  const existing = await b.getSavedSnapshot(name).catch(() => null);
  if (existing && !process.argv.includes("--force")) {
    log(`saved snapshot ${name} already exists (use --force to rebuild)`);
    console.log(`BOAT_BASE_SNAPSHOT_ID=${name}`);
    return;
  }
  const t0 = Date.now();
  const s = await b.create({ name: `hindsight-base-${commit.slice(0, 7)}`, ttlSeconds: 3600, noEnv: true, labels: { app: "hindsight", role: "base" } });
  log(`base sandbox ${s.id} (${s.state})`);
  try {
    await b.waitReady(s.id);
    log(`ready in ${Date.now() - t0} ms`);
    const run = async (cmd: string, timeoutSeconds = 300) => {
      const r = await b.exec(s.id, cmd, { timeoutSeconds });
      if (r.exitCode !== 0) throw new Error(`"${cmd.slice(0, 80)}" exit ${r.exitCode}: ${(r.stderr || r.stdout).slice(-800)}`);
      return r.stdout.trim();
    };
    log("node", await run("node -v && npm -v | tr '\\n' ' '"));

    // repo at the pinned commit
    const cloned = await b.exec(s.id, `git clone -q ${remote} hindsight && cd hindsight && git checkout -q ${commit} && git rev-parse HEAD`, { timeoutSeconds: 180 });
    if (cloned.exitCode === 0) {
      log(`cloned ${remote} at ${cloned.stdout.trim()}`);
    } else {
      log(`git clone refused (${cloned.stderr.trim().split("\n").pop()}): uploading git archive ${commit.slice(0, 7)} instead`);
      const tgz = execSync(`git archive --format=tar.gz ${commit}`, { maxBuffer: 64 * 1024 * 1024 });
      await b.writeFile(s.id, "/tmp/hindsight.tgz", tgz);
      await run(`rm -rf hindsight && mkdir hindsight && tar -xzf /tmp/hindsight.tgz -C hindsight && echo ${commit} > hindsight/.commit && rm /tmp/hindsight.tgz`);
      log(`uploaded ${(tgz.length / 1024).toFixed(0)} KiB`);
    }

    const tci = Date.now();
    log("npm ci …");
    await run("cd hindsight && npm ci --no-audit --no-fund --loglevel=error 2>&1 | tail -5", 600);
    log(`npm ci done in ${((Date.now() - tci) / 1000).toFixed(0)} s`);
    log("worker check:", await run("cd hindsight && npx tsx scripts/worker.ts --help 2>&1 | head -3 || true", 120));

    // outbound lockdown + isolation check
    if (hostsOf(appUrl, verdaUrl).length) {
      const policy = workerNetworkPolicy(appUrl, verdaUrl);
      const np = await b.setNetwork(s.id, policy);
      log("network policy", JSON.stringify((np as { network?: unknown }).network ?? np));
      const g = await b.exec(s.id, "curl -sS -m 8 -o /dev/null -w '%{http_code}' https://www.google.com", { timeoutSeconds: 30 });
      log(`google.com from the VM: exit ${g.exitCode} ${g.stdout}${g.stderr.trim() ? ` (${g.stderr.trim()})` : ""} → ${g.exitCode !== 0 ? "BLOCKED (ok)" : "REACHABLE (NOT ok)"}`);
      if (hostsOf(appUrl).length) {
        const h = await b.exec(s.id, `curl -sS -m 10 -H 'ngrok-skip-browser-warning: 1' ${appUrl.replace(/\/$/, "")}/api/health`, { timeoutSeconds: 30 });
        log(`APP_URL/api/health from the VM: exit ${h.exitCode} ${h.stdout.slice(0, 80)}`);
      }
      // the saved snapshot stores the disk only: every run VM gets its policy again at create time (src/exec/boat.ts)
    }

    const saved = await b.saveSnapshot(s.id, name);
    log("saving snapshot", JSON.stringify(saved).slice(0, 300));
    for (let i = 0; i < 180; i++) {
      const snap = await b.getSavedSnapshot(name);
      const st = String(snap?.state ?? snap?.status ?? "");
      if (/ready|completed|available/.test(st)) {
        log(`saved snapshot ${name} ${st} after ${((Date.now() - t0) / 1000).toFixed(0)} s total`);
        break;
      }
      if (/fail|error/.test(st)) throw new Error(`snapshot ${name} ${st}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
    console.log(`\nBOAT_BASE_SNAPSHOT_ID=${name}`);
  } finally {
    if (keep) log(`--keep: base sandbox ${s.id} left running (ttl 1 h)`);
    else {
      await b.destroy(s.id);
      log(`deleted base sandbox ${s.id}`);
    }
  }
}

main().catch((e) => {
  console.error("[boat:setup] FAILED:", (e as Error).message);
  process.exit(1);
});
