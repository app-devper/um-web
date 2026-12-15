import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { answersStoredToken, endsSessionOn401, serverUnavailable, sessionRefused } from "./api";

function httpError(status: number): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("failed", "ERR_BAD_RESPONSE", config, null, {
    status,
    statusText: "",
    headers: {},
    config,
    data: {},
  });
}

describe("endsSessionOn401", () => {
  it("lets passkey and ticket-exchange failures reach their own UI", () => {
    expect(endsSessionOn401("/auth/passkey/login")).toBe(false);
    expect(endsSessionOn401("/auth/exchange")).toBe(false);
  });
  it("lets a wrong password on the login form stay on screen", () => {
    expect(endsSessionOn401("/auth/login")).toBe(false);
  });
  it("ends the session for every other 401", () => {
    expect(endsSessionOn401("/user/info")).toBe(true);
    expect(endsSessionOn401("/auth/keep-alive")).toBe(true);
    expect(endsSessionOn401("/auth/passkeys")).toBe(true);
    expect(endsSessionOn401("/auth/logout")).toBe(true);
  });
});

describe("sessionRefused", () => {
  it("is true only when UM answered 401", () => {
    expect(sessionRefused(httpError(401))).toBe(true);
  });
  it("is false for a server error or a network failure, which leave the token valid", () => {
    expect(sessionRefused(httpError(500))).toBe(false);
    expect(sessionRefused(httpError(429))).toBe(false);
    expect(sessionRefused(new AxiosError("Network Error", "ERR_NETWORK"))).toBe(false);
    expect(sessionRefused(new Error("boom"))).toBe(false);
  });
});

describe("serverUnavailable", () => {
  it("is true when trying again may help", () => {
    expect(serverUnavailable(new AxiosError("Network Error", "ERR_NETWORK"))).toBe(true);
    expect(serverUnavailable(httpError(503))).toBe(true);
    expect(serverUnavailable(httpError(429))).toBe(true);
  });
  it("is false when UM gave a final answer", () => {
    expect(serverUnavailable(httpError(401))).toBe(false);
    expect(serverUnavailable(httpError(403))).toBe(false);
    expect(serverUnavailable(httpError(404))).toBe(false);
    expect(serverUnavailable(new Error("boom"))).toBe(false);
  });
});

describe("answersStoredToken", () => {
  it("ignores an answer to an older token once another one is stored", () => {
    expect(answersStoredToken("Bearer old", "new")).toBe(false);
    expect(answersStoredToken("Bearer new", "new")).toBe(true);
  });
  it("holds when nothing is stored any more", () => {
    expect(answersStoredToken("Bearer old", null)).toBe(true);
    expect(answersStoredToken(undefined, null)).toBe(true);
  });
});
