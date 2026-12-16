import { z } from "zod";

const required = (label: string, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

export const credentialsSchema = z.object({
  email: z.string({ error: "Email is required." }).trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  password: z
    .string({ error: "Password is required." })
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
});

export const lyricsSchema = z.object({
  topic: required("Song topic", 500),
  genre: required("Genre", 40),
  mood: required("Mood", 40),
  language: required("Language", 40),
});

export const promptSchema = z.object({
  idea: required("Music idea", 500),
  genre: required("Genre", 40),
  mood: required("Mood", 40),
  instruments: z
    .array(required("Instrument", 40), { error: "Pick at least one instrument." })
    .min(1, "Pick at least one instrument.")
    .max(8, "Pick up to 8 instruments."),
  vocals: required("Vocal style", 40),
  energy: required("Tempo or energy", 40),
});

export type LyricsInput = z.infer<typeof lyricsSchema>;
export type PromptInput = z.infer<typeof promptSchema>;
