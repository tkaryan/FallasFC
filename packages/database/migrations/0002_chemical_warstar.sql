CREATE TABLE "match_stats" (
	"participant_id" uuid PRIMARY KEY NOT NULL,
	"goals" smallint DEFAULT 0 NOT NULL,
	"assists" smallint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "match_stats_range" CHECK ("match_stats"."goals" between 0 and 30 and "match_stats"."assists" between 0 and 30)
);
--> statement-breakpoint
ALTER TABLE "match_stats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mvp_votes" (
	"voter_id" uuid PRIMARY KEY NOT NULL,
	"candidate_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mvp_votes_not_self" CHECK ("mvp_votes"."voter_id" <> "mvp_votes"."candidate_id")
);
--> statement-breakpoint
ALTER TABLE "mvp_votes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "match_stats" ADD CONSTRAINT "match_stats_participant_id_match_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."match_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mvp_votes" ADD CONSTRAINT "mvp_votes_voter_id_match_participants_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."match_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mvp_votes" ADD CONSTRAINT "mvp_votes_candidate_id_match_participants_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."match_participants"("id") ON DELETE cascade ON UPDATE no action;