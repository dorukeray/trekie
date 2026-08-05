CREATE TYPE "public"."weekly_review_commitment_disposition" AS ENUM('active', 'paused', 'dropped', 'waiting', 'blocked', 'at_risk');--> statement-breakpoint
CREATE TYPE "public"."weekly_review_process_decision" AS ENUM('resolve', 'defer');--> statement-breakpoint
CREATE TYPE "public"."weekly_review_status" AS ENUM('in_progress', 'committed');--> statement-breakpoint
CREATE TYPE "public"."weekly_review_step" AS ENUM('process', 'understand', 'decide', 'plan', 'improve', 'complete');--> statement-breakpoint
CREATE TABLE "weekly_review_commitments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"project_id" uuid NOT NULL,
	"project_revision" integer NOT NULL,
	"project_name" text NOT NULL,
	"current_status" text NOT NULL,
	"next_action" text,
	"disposition" "weekly_review_commitment_disposition",
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weekly_review_process_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"source_id" text NOT NULL,
	"source_type" text NOT NULL,
	"project_id" uuid,
	"title" text NOT NULL,
	"detail" text NOT NULL,
	"decision" "weekly_review_process_decision",
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weekly_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"shared_project_id" uuid,
	"origin" "origin" DEFAULT 'user' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"week_start" text NOT NULL,
	"status" "weekly_review_status" DEFAULT 'in_progress' NOT NULL,
	"step" "weekly_review_step" DEFAULT 'process' NOT NULL,
	"plan" jsonb,
	"experiment" jsonb,
	"committed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "weekly_review_commitments" ADD CONSTRAINT "weekly_review_commitments_review_id_weekly_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."weekly_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_review_commitments" ADD CONSTRAINT "weekly_review_commitments_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_review_commitments" ADD CONSTRAINT "weekly_review_commitments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_review_process_items" ADD CONSTRAINT "weekly_review_process_items_review_id_weekly_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."weekly_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_review_process_items" ADD CONSTRAINT "weekly_review_process_items_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_review_process_items" ADD CONSTRAINT "weekly_review_process_items_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_reviews" ADD CONSTRAINT "weekly_reviews_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "weekly_review_commitments_review_idx" ON "weekly_review_commitments" USING btree ("review_id");--> statement-breakpoint
CREATE INDEX "weekly_review_commitments_owner_idx" ON "weekly_review_commitments" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "weekly_review_commitments_project_idx" ON "weekly_review_commitments" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "weekly_review_process_items_review_idx" ON "weekly_review_process_items" USING btree ("review_id");--> statement-breakpoint
CREATE INDEX "weekly_review_process_items_owner_idx" ON "weekly_review_process_items" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_reviews_owner_week_unique" ON "weekly_reviews" USING btree ("owner_id","week_start");--> statement-breakpoint
CREATE INDEX "weekly_reviews_owner_idx" ON "weekly_reviews" USING btree ("owner_id");