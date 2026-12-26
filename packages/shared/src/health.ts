import { z } from "zod";

const stateSchema = z.enum(["ok", "error"]);

export const healthResponseSchema = z.object({
  status: stateSchema,
  db: stateSchema,
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
