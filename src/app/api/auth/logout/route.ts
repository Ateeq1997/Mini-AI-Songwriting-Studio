import { fail } from "@/lib/api";
import { destroySession } from "@/lib/auth";

export async function POST() {
  try {
    await destroySession();
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Logout failed:", error);
    return fail(500, "Could not log you out. Please try again.");
  }
}
