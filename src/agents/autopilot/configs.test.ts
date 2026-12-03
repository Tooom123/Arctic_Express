/** Hosted agent configs (owner: MONEY): shared agents, versions, ownership, unique ids. */
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_PATH = `${process.env.TMPDIR ?? "/tmp"}/hindsight-configs-test-${process.pid}-${Date.now()}.sqlite`;
});

import { createHostedAgent, getConfig, listVersions, ownerOf, updateConfig } from "./configs";

describe("shared agents", () => {
  it("demo defaults to v1 (the naive agent) and serves every vN.json", () => {
    expect(getConfig("demo")?.version).toBe(1);
    expect(getConfig("demo", 2)?.version).toBe(2);
    expect(getConfig("demo", 2)?.agentId).toBe("demo");
    expect(getConfig("demo", 99)).toBeNull();
  });

  it("serves the no-LLM baseline", () => {
    expect(getConfig("baseline")).toMatchObject({ agentId: "baseline", version: 1 });
  });

  it("shared agents have no owner and cannot be patched through ownership checks", () => {
    expect(ownerOf("demo")).toBeNull();
    expect(ownerOf("baseline")).toBeNull();
    expect(ownerOf("agent_nope")).toBeUndefined();
  });
});

describe("hosted agents", () => {
  it("get unique ids even when created in the same millisecond", () => {
    const ids = new Set(Array.from({ length: 20 }, () => createHostedAgent("acct_x").agentId));
    expect(ids.size).toBe(20);
  });

  it("start from demo v1, belong to their account, and version on each patch", () => {
    const a = createHostedAgent("acct_y");
    expect(ownerOf(a.agentId)).toBe("acct_y");
    expect(a).toMatchObject({ version: 1, model: getConfig("demo", 1)!.model });
    const r = updateConfig(a.agentId, { maxToolCallsPerStep: 5 }, "test");
    expect(r.ok && r.config.version).toBe(2);
    expect(updateConfig(a.agentId, { nope: 1 }).ok).toBe(false);
    expect(updateConfig(a.agentId, {}).ok).toBe(false);
    expect(listVersions(a.agentId).map((v) => v.version)).toEqual([1, 2]);
    expect(getConfig(a.agentId, 1)?.maxToolCallsPerStep).not.toBe(undefined);
  });

  it("a fork copies the source config as version 1", () => {
    const f = createHostedAgent("acct_z", getConfig("demo", 2)!);
    expect(f).toMatchObject({ version: 1, systemPrompt: getConfig("demo", 2)!.systemPrompt });
    expect(ownerOf(f.agentId)).toBe("acct_z");
  });
});
