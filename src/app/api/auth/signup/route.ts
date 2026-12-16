import { fail, parseBody } from "@/lib/api";
import { createSession, hashPassword } from "@/lib/auth";
import { query } from "@/lib/db";
import { credentialsSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const { data, response } = await parseBody(request, credentialsSchema);
  if (response) return response;
  try {
    // The 10 starting credits are the column default in db/schema.sql.
    const [user] = await query<{ id: string }>(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       ON CONFLICT (email) DO NOTHING RETURNING id`,
      [data.email, await hashPassword(data.password)],
    );
    if (!user) return fail(409, "An account with this email already exists.");
    await createSession(user.id);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("Signup failed:", error);
    return fail(500, "Could not create your account. Please try again.");
  }
}
