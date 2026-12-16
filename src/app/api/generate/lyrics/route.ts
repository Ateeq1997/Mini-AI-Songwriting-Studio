import { generateLyrics } from "@/lib/ai";
import { handleGeneration } from "@/lib/api";
import { lyricsSchema } from "@/lib/validation";

export const maxDuration = 60;

export async function POST(request: Request) {
  return handleGeneration(request, "lyrics", lyricsSchema, generateLyrics);
}
