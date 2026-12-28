import { describe, expect, test } from "bun:test";
import { loadConfig } from "../utils/modules/config";

const production = { NODE_ENV: "production", PUBLIC_BASE_URL: "https://snip.example.com", FRONTEND_URL: "https://urlshortener-a9h.pages.dev" };

describe("configuration", () => {
    test("development has safe local defaults", () => {
        const config = loadConfig({});
        expect(config.publicBaseUrl).toBe("http://localhost:8000");
        expect(config.frontendOrigin).toBe("http://localhost:3000");
        expect(config.trustProxy).toBe(false);
        expect(config.rateLimit.limits).toEqual({ shorten: 30, custom: 10, delete: 10, redirect: 600 });
    });

    test("production requires PUBLIC_BASE_URL and FRONTEND_URL", () => {
        expect(() => loadConfig({ ...production, PUBLIC_BASE_URL: undefined })).toThrow(/PUBLIC_BASE_URL is required/);
        expect(() => loadConfig({ ...production, FRONTEND_URL: undefined })).toThrow(/FRONTEND_URL is required/);
        expect(loadConfig(production).publicBaseUrl).toBe("https://snip.example.com");
    });

    test("PUBLIC_BASE_URL must be an origin, and https in production", () => {
        expect(() => loadConfig({ ...production, PUBLIC_BASE_URL: "http://snip.example.com" })).toThrow(/https/);
        expect(() => loadConfig({ PUBLIC_BASE_URL: "https://snip.example.com/s" })).toThrow(/origin/);
        expect(() => loadConfig({ PUBLIC_BASE_URL: "snip.example.com" })).toThrow(/absolute URL/);
        expect(() => loadConfig({ PUBLIC_BASE_URL: "ftp://snip.example.com" })).toThrow(/http or https/);
        expect(loadConfig({ PUBLIC_BASE_URL: "https://snip.example.com/" }).publicBaseUrl).toBe("https://snip.example.com");
    });

    test("FRONTEND_URL is normalised to the exact origin browsers send", () => {
        expect(loadConfig({ FRONTEND_URL: "https://urlshortener-a9h.pages.dev/" }).frontendOrigin).toBe("https://urlshortener-a9h.pages.dev");
        expect(() => loadConfig({ FRONTEND_URL: "https://urlshortener-a9h.pages.dev/app" })).toThrow(/origin/);
    });

    test("TRUST_PROXY accepts a hop count or proxy addresses but refuses to trust everyone", () => {
        expect(loadConfig({ TRUST_PROXY: "1" }).trustProxy).toBe(1);
        expect(loadConfig({ TRUST_PROXY: "loopback, 172.16.0.0/12" }).trustProxy).toEqual(["loopback", "172.16.0.0/12"]);
        expect(() => loadConfig({ TRUST_PROXY: "true" })).toThrow(/TRUST_PROXY/);
    });

    test("rate limits must be non-negative integers", () => {
        expect(loadConfig({ RATE_LIMIT_SHORTEN: "0" }).rateLimit.limits.shorten).toBe(0);
        expect(() => loadConfig({ RATE_LIMIT_SHORTEN: "-1" })).toThrow(/RATE_LIMIT_SHORTEN/);
        expect(() => loadConfig({ RATE_LIMIT_DELETE: "ten" })).toThrow(/RATE_LIMIT_DELETE/);
        expect(() => loadConfig({ RATE_LIMIT_WINDOW_SECONDS: "0" })).toThrow(/RATE_LIMIT_WINDOW_SECONDS/);
    });
});
