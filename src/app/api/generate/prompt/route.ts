import { generateMusicPrompt } from "@/lib/ai";
import { handleGeneration } from "@/lib/api";
import { promptSchema } from "@/lib/validation";

export const maxDuration = 60;

export async function POST(request: Request) {
  return handleGeneration(request, "prompt", promptSchema, generateMusicPrompt);
}
