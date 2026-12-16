import "server-only";
import { z } from "zod";
import { AIError } from "./ai";
import { getUser } from "./auth";
import { chargeAndSave } from "./generations";
import { COSTS, type GenerationType } from "./types";

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Reads and validates a JSON body. Returns the data, or a ready 400 response. */
export async function parseBody<T>(request: Request, schema: z.ZodType<T>) {
  const body = await request.json().catch(() => null);
  const result = schema.safeParse(body ?? {});
  if (result.success) return { data: result.data };
  return { response: fail(400, result.error.issues[0].message) };
}

/** The shared flow behind both generate endpoints. */
export async function handleGeneration<T>(
  request: Request,
  type: GenerationType,
  schema: z.ZodType<T>,
  generate: (input: T) => Promise<string>,
) {
  try {
    const user = await getUser();
    if (!user) return fail(401, "Please log in again.");

    const { data, response } = await parseBody(request, schema);
    if (response) return response;

    const cost = COSTS[type];
    const tooPoor = `You need ${cost} credits for this, but you don't have enough left.`;
    // Cheap check first, so we never call the AI for a user who can't pay.
    if (user.credits < cost) return fail(402, tooPoor);

    const output = await generate(data); // throws on failure, before any charge

    const result = await chargeAndSave(user.id, type, cost, data, output);
    return result ? Response.json(result) : fail(402, tooPoor);
  } catch (error) {
    if (error instanceof AIError) return fail(error.status, `${error.message} No credits were used.`);
    console.error(`Generating ${type} failed:`, error);
    return fail(500, "Something went wrong on our side. No credits were used.");
  }
}
