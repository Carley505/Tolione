"use client";

import * as React from "react";

async function fetchFormToken(): Promise<string | null> {
  try {
    const response = await fetch("/api/form-token", { cache: "no-store" });
    if (!response.ok) return null;
    const data = (await response.json()) as { token?: string };
    return data.token ?? null;
  } catch {
    return null;
  }
}

export function useFormToken() {
  const [token, setToken] = React.useState<string>("");

  const refreshToken = React.useCallback(async () => {
    const nextToken = await fetchFormToken();
    if (nextToken) {
      setToken(nextToken);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetchFormToken().then((nextToken) => {
      if (active && nextToken) {
        setToken(nextToken);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { token, refreshToken };
}
