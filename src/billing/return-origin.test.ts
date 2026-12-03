/** returnOrigin: CREEM sends the buyer back to the page's own origin only when it is APP_URL's or localhost. */
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_PATH = `${process.env.TMPDIR ?? "/tmp"}/hindsight-return-origin-${process.pid}-${Date.now()}.sqlite`;
});

import { returnOrigin } from "./credits";

const APP = "https://tunnel.example.dev/";

describe("returnOrigin", () => {
  it("falls back to APP_URL without a return URL", () => {
    expect(returnOrigin(undefined, APP)).toBe("https://tunnel.example.dev");
  });
  it("keeps localhost and 127.0.0.1 origins, dropping the path", () => {
    expect(returnOrigin("http://localhost:3000/wallet?checkout=success", APP)).toBe("http://localhost:3000");
    expect(returnOrigin("http://127.0.0.1:3001/anything", APP)).toBe("http://127.0.0.1:3001");
  });
  it("keeps APP_URL's own origin", () => {
    expect(returnOrigin("https://tunnel.example.dev/wallet", APP)).toBe("https://tunnel.example.dev");
  });
  it("refuses other sites and schemes", () => {
    expect(returnOrigin("https://evil.example.com/wallet", APP)).toBe("https://tunnel.example.dev");
    expect(returnOrigin("https://localhost.evil.com/wallet", APP)).toBe("https://tunnel.example.dev");
    expect(returnOrigin("javascript:alert(1)", APP)).toBe("https://tunnel.example.dev");
    expect(returnOrigin("not a url", APP)).toBe("https://tunnel.example.dev");
  });
});
