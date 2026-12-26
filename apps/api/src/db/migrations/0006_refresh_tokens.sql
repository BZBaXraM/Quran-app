ALTER TABLE "session" ADD COLUMN "previous_token" text;--> statement-breakpoint
ALTER TABLE "session" ADD COLUMN "rotated_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "session_family_idx" ON "session" USING btree (split_part("token", '.', 1));