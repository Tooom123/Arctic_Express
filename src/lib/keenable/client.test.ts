import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../config", () => ({
  config: {
    DATABASE_PATH: ":memory:",
    DEMO_MODE: "live",
    KEENABLE_API_KEY: "test-credential",
    KEENABLE_BASE_URL: "https://api.keenable.ai",
    KEENABLE_MAX_RPS: 1000,
  },
}));
import { config } from "../config";
import { cached, database } from "../cache";
import { timeMachineSearch, search } from "./client";
const page = {
  url: "https://example.com",
  title: "Example",
  snippet: "Evidence",
  acquired_at: "2025-01-01",
};
function reply(usage: unknown) {
  return new Response(JSON.stringify({ results: [page], usage }));
}
beforeEach(() => {
  config.DEMO_MODE = "live";
  database().exec("DELETE FROM http_cache");
});
afterEach(() => vi.unstubAllGlobals());
describe("provider resilience and replay", () => {
  it("accepts both verified billing formats and passes the simulated cutoff", async () => {
    const mock = vi
      .fn()
      .mockResolvedValueOnce(reply({ total: { amount: 0.004 } }))
      .mockResolvedValueOnce(reply({ cost: { amount: 0.004 } }));
    vi.stubGlobal("fetch", mock);
    const historical = await timeMachineSearch(
      "earnings",
      "2025-03-01T00:00:00Z",
    );
    const regular = await search({ query: "earnings" });
    expect(historical.usage.usd).toBe(0.004);
    expect(regular.usage.usd).toBe(0.004);
    expect(JSON.parse(mock.mock.calls[0][1].body).as_of).toBe(
      "2025-03-01T00:00:00Z",
    );
  });
  it("retries 429 and server errors but refuses authentication errors", async () => {
    const mock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockResolvedValueOnce(reply({ total: { amount: 0 } }));
    vi.stubGlobal("fetch", mock);
    await timeMachineSearch("a", "2025-01-01T00:00:00Z");
    expect(mock).toHaveBeenCalledTimes(2);
    mock.mockReset().mockResolvedValue(new Response("", { status: 401 }));
    await expect(
      timeMachineSearch("b", "2025-01-01T00:00:00Z"),
    ).rejects.toMatchObject({ status: 401 });
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("records once, replays offline at zero incremental cost, isolates credentials", async () => {
    config.DEMO_MODE = "record";
    const mock = vi.fn().mockResolvedValue(reply({ total: { amount: 0.004 } }));
    vi.stubGlobal("fetch", mock);
    await timeMachineSearch("cached", "2025-01-01T00:00:00Z");
    config.DEMO_MODE = "cached";
    expect(
      (await timeMachineSearch("cached", "2025-01-01T00:00:00Z")).usage.usd,
    ).toBe(0);
    await expect(
      timeMachineSearch("cached", "2025-01-01T00:00:00Z", { apiKey: "other" }),
    ).rejects.toThrow("offline_cache_miss");
    expect(mock).toHaveBeenCalledTimes(1);
    expect(
      JSON.stringify(database().prepare("SELECT * FROM http_cache").all()),
    ).not.toContain("test-credential");
  });
  it("deduplicates concurrent recorded requests and recovers after failure", async () => {
    config.DEMO_MODE = "record";
    let calls = 0;
    const fn = async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 10));
      return { ok: true };
    };
    await Promise.all([cached("single", fn), cached("single", fn)]);
    expect(calls).toBe(1);
    await expect(
      cached("retry", async () => {
        throw new Error("failed");
      }),
    ).rejects.toThrow("failed");
    expect(await cached("retry", fn)).toEqual({ ok: true });
  });
});

import { isImmutable } from "./client";
describe("isImmutable", () => {
  it("archive reads at a past date are cacheable, live or future-facing ones are not", () => {
    expect(isImmutable("time-machine/search", { as_of: "2025-03-01T00:00:00.000Z" })).toBe(true);
    expect(isImmutable("time-machine/fetch", { as_of: new Date().toISOString() })).toBe(false);
    expect(isImmutable("search", { acquired_before: "2025-03-01T00:00:00.000Z" })).toBe(true);
    expect(isImmutable("search", { acquired_after: "2025-03-01T00:00:00.000Z" })).toBe(false);
    expect(isImmutable("time-machine/versions", { url: "x" })).toBe(false);
    expect(isImmutable("fetch", {})).toBe(false);
  });
});

describe("fetchLive", () => {
  it("accepts a live /fetch answer without a usage field", async () => {
    const { fetchLive } = await import("./client");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ results: [{ url: "https://a.com/", title: "A", content: "body" }] }), { status: 200 })));
    const r = await fetchLive(["https://a.com/"]);
    expect(r.pages[0]!.content).toBe("body");
    expect(r.usage.usd).toBe(0);
  });
});
