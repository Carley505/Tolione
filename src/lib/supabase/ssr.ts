import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export class PortalAuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PortalAuthConfigError";
  }
}

export function getPublicSupabaseServerEnv(): {
  url: string;
  publishableKey: string;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (
    !url ||
    !publishableKey ||
    url.includes("your-project-ref") ||
    publishableKey.includes("your-supabase")
  ) {
    throw new PortalAuthConfigError(
      "Supabase SSR auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }

  return { url, publishableKey };
}

export async function createPortalServerClient(): Promise<SupabaseClient> {
  const { url, publishableKey } = getPublicSupabaseServerEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component render where headers/cookies are immutable;
          // proxy.ts handles token refresh persistence across requests.
        }
      },
    },
  });
}
