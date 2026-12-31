ALTER TABLE "match_participants" ADD COLUMN "lineup_x" integer;--> statement-breakpoint
ALTER TABLE "match_participants" ADD COLUMN "lineup_y" integer;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "pitch_size" integer;--> statement-breakpoint
ALTER TABLE "match_participants" ADD CONSTRAINT "match_participants_lineup" CHECK (("match_participants"."lineup_x" is null) = ("match_participants"."lineup_y" is null) and "match_participants"."lineup_x" between 0 and 100 and "match_participants"."lineup_y" between 0 and 100);--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_pitch_size" CHECK ("matches"."pitch_size" between 5 and 11);