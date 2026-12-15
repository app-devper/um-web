import { describe, expect, it } from "vitest";
import { describeUserAgent } from "./user-agent";

describe("describeUserAgent", () => {
  it("names iOS for an iPhone, whose user agent also says Mac OS X", () => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
    expect(describeUserAgent(ua)).toBe("Safari on iOS (mobile)");
  });
  it("names the browser from its mobile token", () => {
    const ios = (token: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 ${token}/130.0 Mobile/15E148 Safari/604.1`;
    expect(describeUserAgent(ios("CriOS"))).toBe("Chrome on iOS (mobile)");
    expect(describeUserAgent(ios("FxiOS"))).toBe("Firefox on iOS (mobile)");
    expect(describeUserAgent(ios("EdgiOS"))).toBe("Edge on iOS (mobile)");
    expect(describeUserAgent("Mozilla/5.0 (Linux; Android 15) Chrome/130.0 Mobile Safari/537.36 EdgA/130.0")).toBe("Edge on Android (mobile)");
  });
  it("names macOS, Android and an unknown device", () => {
    expect(describeUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0 Safari/537.36")).toBe("Chrome on macOS");
    expect(describeUserAgent("Mozilla/5.0 (Linux; Android 15) Chrome/130.0 Mobile Safari/537.36")).toBe("Chrome on Android (mobile)");
    expect(describeUserAgent("")).toBe("Unknown device");
  });
});
