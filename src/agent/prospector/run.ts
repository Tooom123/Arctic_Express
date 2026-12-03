/** Boucle autonome (process séparé : en local, puis sur VM boat pour le train). */
import { config } from "@/lib/config";
import { tick } from "./index";

async function main() {
  if (!config.PROSPECTOR_ENABLED) return console.log("PROSPECTOR_ENABLED=false");
  for (;;) {
    if (!config.PROSPECTOR_KILL_SWITCH) await tick().catch((e) => console.error("[prospector]", e));
    await new Promise((r) => setTimeout(r, config.PROSPECTOR_TICK_SECONDS * 1000));
  }
}
main();
