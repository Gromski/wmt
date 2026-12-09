import { headers } from "next/headers";

import { generateAppleDeveloperToken } from "@/lib/apple-dev-token";
import { auth } from "@/lib/auth";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "admin") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const token = await generateAppleDeveloperToken();
    // The developer JWT must never be cached by a browser or intermediary.
    return Response.json(
      { token },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    // Detail can name missing env keys — log it server-side, never echo it.
    console.error("[apple-token] token generation failed:", err);
    return Response.json({ error: "Token generation failed" }, { status: 500 });
  }
}
