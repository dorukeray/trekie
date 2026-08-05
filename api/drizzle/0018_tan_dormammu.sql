CREATE TYPE "public"."daily_review_loop_disposition" AS ENUM('resolve', 'carry_forward');--> statement-breakpoint
CREATE TYPE "public"."daily_review_main_outcome_disposition" AS ENUM('preserve', 'move', 'drop', 'none');--> statement-breakpoint
CREATE TYPE "public"."daily_review_status" AS ENUM('in_progress', 'closed');--> statement-breakpoint
CREATE TYPE "public"."daily_review_step" AS ENUM('summary', 'open_loops', 'tomorrow', 'complete');--> statement-breakpoint
CREATE TABLE "daily_review_open_loops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"project_id" uuid,
	"source_id" text,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"detail" text NOT NULL,
	"disposition" "daily_review_loop_disposition",
	"resolution" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"origin" "origin" DEFAULT 'user' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"date" text NOT NULL,
	"status" "daily_review_status" DEFAULT 'in_progress' NOT NULL,
	"step" "daily_review_step" DEFAULT 'summary' NOT NULL,
	"main_outcome_disposition" "daily_review_main_outcome_disposition",
	"tomorrow_proposal" jsonb,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "daily_review_open_loops" ADD CONSTRAINT "daily_review_open_loops_review_id_daily_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."daily_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_review_open_loops" ADD CONSTRAINT "daily_review_open_loops_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_review_open_loops" ADD CONSTRAINT "daily_review_open_loops_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_reviews" ADD CONSTRAINT "daily_reviews_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "daily_review_open_loops_review_idx" ON "daily_review_open_loops" USING btree ("review_id");--> statement-breakpoint
CREATE INDEX "daily_review_open_loops_owner_idx" ON "daily_review_open_loops" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_reviews_owner_date_unique" ON "daily_reviews" USING btree ("owner_id","date");--> statement-breakpoint
CREATE INDEX "daily_reviews_owner_idx" ON "daily_reviews" USING btree ("owner_id");