import { NextResponse } from "next/server";
import { createFormToken } from "@/lib/spam";

export async function GET() {
  const token = createFormToken();
  return NextResponse.json(
    { token },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
