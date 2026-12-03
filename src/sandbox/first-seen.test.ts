import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../lib/config", () => ({ config: { KEENABLE_TIME_MACHINE_ENABLED: true, DATABASE_PATH: ":memory:", DEMO_MODE: "live" } }));
vi.mock("../lib/keenable/client", () => ({ timeMachineSearch: vi.fn(), search: vi.fn() }));
import { bornAfter } from "./first-seen";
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
