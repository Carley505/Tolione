import { afterEach, describe, expect, it, vi } from "vitest";
import { shouldShowPlaceholders } from "@/lib/site-config";

describe("shouldShowPlaceholders", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("hides placeholders in Vercel production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SHOW_PLACEHOLDERS", "true");
    expect(shouldShowPlaceholders()).toBe(false);
  });

  it("hides placeholders when NODE_ENV is production by default", () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SHOW_PLACEHOLDERS", "");
    expect(shouldShowPlaceholders()).toBe(false);
  });

  it("shows placeholders in development unless disabled", () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SHOW_PLACEHOLDERS", "true");
    expect(shouldShowPlaceholders()).toBe(true);
  });
});
