CREATE TYPE "public"."player_skill" AS ENUM('SPEED', 'FINISHING', 'PASSING', 'DRIBBLING', 'DEFENDING', 'GRIT');--> statement-breakpoint
CREATE TABLE "skill_ratings" (
	"player_id" uuid NOT NULL,
	"rater_id" uuid NOT NULL,
	"skill" "player_skill" NOT NULL,
	"score" smallint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skill_ratings_player_id_rater_id_skill_pk" PRIMARY KEY("player_id","rater_id","skill"),
	CONSTRAINT "skill_ratings_range" CHECK ("skill_ratings"."score" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "skill_ratings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "skin_tone" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "hair_style" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "hair_color" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "jersey_number" smallint;--> statement-breakpoint
ALTER TABLE "skill_ratings" ADD CONSTRAINT "skill_ratings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_ratings" ADD CONSTRAINT "skill_ratings_rater_id_players_id_fk" FOREIGN KEY ("rater_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "skill_ratings_rater_id_index" ON "skill_ratings" USING btree ("rater_id");--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_avatar" CHECK ("players"."skin_tone" between 0 and 4 and "players"."hair_style" between 0 and 4 and "players"."hair_color" between 0 and 4 and "players"."jersey_number" between 0 and 99);