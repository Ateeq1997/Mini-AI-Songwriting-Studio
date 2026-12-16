import { fail, parseBody } from "@/lib/api";
import { createSession, verifyPassword } from "@/lib/auth";
import { query } from "@/lib/db";
import { credentialsSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const { data, response } = await parseBody(request, credentialsSchema);
  if (response) return response;
  try {
    const [user] = await query<{ id: string; password_hash: string }>(
      "SELECT id, password_hash FROM users WHERE email = $1",
      [data.email],
    );
    // Same message either way, so it doesn't reveal which emails exist.
    if (!user || !(await verifyPassword(data.password, user.password_hash))) {
      return fail(401, "Incorrect email or password.");
    }
    await createSession(user.id);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Login failed:", error);
    return fail(500, "Could not log you in. Please try again.");
  }
}
