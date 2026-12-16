// Shared by server and browser code, so nothing secret belongs here.
export const COSTS = { lyrics: 5, prompt: 2 } as const;

export type GenerationType = keyof typeof COSTS;

export type Generation = {
  id: string;
  type: GenerationType;
  input: Record<string, string | string[]>;
  output: string;
  creditsUsed: number;
  createdAt: string;
};
