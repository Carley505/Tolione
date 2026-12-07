import type { NextRequest } from "next/server";
import { updatePortalSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updatePortalSession(request);
}

export const config = {
  matcher: ["/portal/:path*", "/auth/:path*", "/api/portal/:path*"],
};
