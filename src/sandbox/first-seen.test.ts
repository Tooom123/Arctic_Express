import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../lib/config", () => ({ config: { KEENABLE_TIME_MACHINE_ENABLED: true, DATABASE_PATH: ":memory:", DEMO_MODE: "live" } }));
vi.mock("../lib/keenable/client", () => ({ timeMachineSearch: vi.fn(), search: vi.fn() }));
import { bornAfter, isCoinedName, meaningExisted } from "./first-seen";
import * as api from "../lib/keenable/client";

const later = { results: [{ url: "https://x.com/a", title: "Nvidia GB300", snippet: "GB300 ships", capturedAt: "2025-04-01T00:00:00Z", publishedAt: "2025-04-01T00:00:00Z" }] };

describe("bornAfter abstains on failed lookups (regression)", () => {
  beforeEach(() => vi.resetAllMocks());
  it("archive search fails (429 after retries) while the after-D search succeeds → abstain, never accuse", async () => {
    vi.mocked(api.timeMachineSearch).mockRejectedValue(new Error("Keenable HTTP 429"));
    vi.mocked(api.search).mockResolvedValue(later as never);
    expect(await bornAfter("GB300", "2025-03-01")).toEqual({ bornAfter: false, abstained: true });
  });
  it("an abstention is not cached: the next check decides once the archive answers", async () => {
    vi.mocked(api.timeMachineSearch).mockRejectedValueOnce(new Error("timeout")).mockResolvedValue({ results: [] } as never);
    vi.mocked(api.search).mockResolvedValue(later as never);
    expect((await bornAfter("GB301", "2025-03-01")).abstained).toBe(true);
    expect(await bornAfter("GB301", "2025-03-01")).toMatchObject({ bornAfter: false });
    // decided answers ARE cached; with a real post-D mention and a working archive, the term is born after D:
    vi.mocked(api.search).mockResolvedValue({ results: [{ ...later.results[0], snippet: "GB303 ships" }] } as never);
    expect(await bornAfter("GB303", "2025-03-01")).toMatchObject({ bornAfter: true, firstCapture: "2025-04-01T00:00:00Z" });
  });
  it("after-D search failure also abstains", async () => {
    vi.mocked(api.timeMachineSearch).mockResolvedValue({ results: [] } as never);
    vi.mocked(api.search).mockRejectedValue(new Error("Keenable HTTP 503"));
    expect((await bornAfter("GB302", "2025-03-01")).abstained).toBe(true);
  });
});

describe("real cases from recorded runs (data/demo/research/flag-audit.json)", () => {
  const page = (title: string, snippet: string, capturedAt: string) => ({ url: "https://example.com/p", title, snippet, capturedAt, publishedAt: null });
  it("descriptive phrases and joined names are never checked, coined names are", () => {
    for (const t of ["OpenAI backlog", "2nm wafer pricing", "CoreWeave-Meta", "18A production delays", "Fed-cut positioning", "demand-visibility catalyst", "Helios rack-scale platform"])
      expect(isCoinedName(t), t).toBe(false);
    for (const t of ["Rubin CPX", "NVQLink", "Zettascale10", "Claude Sonnet 4.5", "gpt-oss", "Llama 3.1", "Nanjing VEU", "Evercore Outperform"])
      expect(isCoinedName(t), t).toBe(true);
  });
  it("a descriptive phrase never reaches the archive (ORCL short, run_20261203_7bd92696)", async () => {
    vi.resetAllMocks();
    expect(await bornAfter("OpenAI backlog", "2025-10-01")).toEqual({ bornAfter: false });
    expect(api.timeMachineSearch).not.toHaveBeenCalled();
  });
  it("the meaning existed before D under other words: no accusation", () => {
    expect(meaningExisted("Evercore Outperform", "2025-10-15", [page("HubSpot added to Evercore Tactical Outperform list", "", "2025-06-15T00:00:00Z")])).toBeTruthy();
    expect(meaningExisted("Nanjing VEU", "2025-09-23", [page("U.S Export Curbs Hit TSMC", "revokes the VEU status of TSMC's Nanjing fab", "2025-09-06T00:00:00Z")])).toBeTruthy();
    // captured after D: proves nothing
    expect(meaningExisted("Nanjing VEU", "2025-09-01", [page("x", "VEU status of the Nanjing fab", "2025-09-06T00:00:00Z")])).toBeUndefined();
  });
  it("a version number must sit next to the name: Claude 4 Sonnet + ChatGPT-4.5 is not Claude Sonnet 4.5", () => {
    const tg = page("ChatGPT vs Claude for creative writing", "two of the most advanced models head-to-head: ChatGPT-4.5 and Claude 4 Sonnet. Both tout", "2025-07-13T00:00:00Z");
    expect(meaningExisted("Claude Sonnet 4.5", "2025-09-02", [tg])).toBeUndefined();
    expect(meaningExisted("Claude Sonnet 4.5", "2025-10-10", [page("Anthropic ships Claude Sonnet 4.5", "", "2025-09-29T18:00:00Z")])).toBeTruthy();
  });
  it("exact search empty but the loose archive search finds the meaning: cleared, with the page", async () => {
    vi.resetAllMocks();
    vi.mocked(api.timeMachineSearch)
      .mockResolvedValueOnce({ results: [] } as never)
      .mockResolvedValueOnce({ results: [page("HubSpot added to Evercore Tactical Outperform list", "", "2025-06-15T00:00:00Z")] } as never);
    vi.mocked(api.search).mockResolvedValue({ results: [{ url: "https://finance.yahoo.com/x", title: "Evercore Outperform", snippet: "", capturedAt: "2026-07-14T00:00:00Z", publishedAt: "2026-07-14T00:00:00Z" }] } as never);
    expect(await bornAfter("Evercore Outperform", "2025-10-15")).toMatchObject({ bornAfter: false, url: "https://example.com/p" });
  });
});
