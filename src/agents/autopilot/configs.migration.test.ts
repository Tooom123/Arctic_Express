import Database from "better-sqlite3";
import {afterEach,expect,it,vi} from "vitest";
vi.mock("@/billing/store",()=>({billingDb:vi.fn(),nowIso:()=>new Date().toISOString()}));
import {billingDb} from "@/billing/store";
import {createHostedAgent,getConfig} from "./configs";
let db:Database.Database;
afterEach(()=>db?.close());
it("preserves the legacy TIME table while creating versioned hosted configurations",()=>{
  db=new Database(":memory:");
  vi.mocked(billingDb).mockReturnValue(db);
  db.exec("CREATE TABLE agent_configs(id TEXT PRIMARY KEY,payload TEXT NOT NULL); INSERT INTO agent_configs VALUES ('legacy','{\"retained\":true}')");
  const agent=createHostedAgent("account-migration");
  expect(getConfig(agent.agentId)?.version).toBe(1);
  expect(db.prepare("SELECT payload FROM time_legacy_agent_configs WHERE id='legacy'").get()).toEqual({payload:'{"retained":true}'});
  expect(createHostedAgent("second-account").agentId).not.toBe(agent.agentId);
});
