import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it, vi } from "vitest";
import { keepAliveTick } from "./keep-alive";

function httpError(status: number): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("failed", "ERR_BAD_RESPONSE", config, null, { status, statusText: "", headers: {}, config, data: {} });
}

describe("keepAliveTick", () => {
  it("renews the token", async () => {
    const result = await keepAliveTick(async () => "new", () => "old");
    expect(result).toEqual({ kind: "renewed", token: "new" });
  });
  it("ends the session when UM answers 401", async () => {
    const result = await keepAliveTick(() => Promise.reject(httpError(401)), () => "old");
    expect(result).toEqual({ kind: "refused" });
  });
  it("keeps the session, and says why, after a 5xx or a network failure", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const err of [httpError(503), new AxiosError("Network Error", "ERR_NETWORK")]) {
      expect(await keepAliveTick(() => Promise.reject(err), () => "old")).toEqual({ kind: "kept" });
    }
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
  it("drops an answer that arrives after logout or a new sign-in", async () => {
    for (const later of [null, "another"]) {
      let stored: string | null = "old";
      const renew = async () => {
        stored = later;
        return "new";
      };
      expect(await keepAliveTick(renew, () => stored)).toEqual({ kind: "kept" });
    }
  });
  it("does not end a new session on a late 401 for the old token", async () => {
    let stored = "old";
    const renew = async () => {
      stored = "new";
      throw httpError(401);
    };
    expect(await keepAliveTick(renew, () => stored)).toEqual({ kind: "kept" });
  });
});
