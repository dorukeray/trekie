CREATE TYPE "public"."topic_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TABLE "context_suggestion_dismissals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"project_id" uuid,
	"note_id" uuid NOT NULL,
	"context_terms" jsonb NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "topics" (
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
	"name" text NOT NULL,
	"summary" text,
	"status" "topic_status" DEFAULT 'active' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "context_suggestion_dismissals" ADD CONSTRAINT "context_suggestion_dismissals_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "context_suggestion_dismissals" ADD CONSTRAINT "context_suggestion_dismissals_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "context_suggestion_dismissals" ADD CONSTRAINT "context_suggestion_dismissals_note_id_notes_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."notes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "context_suggestion_dismissals_owner_idx" ON "context_suggestion_dismissals" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "context_suggestion_dismissals_project_idx" ON "context_suggestion_dismissals" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "context_suggestion_dismissals_note_idx" ON "context_suggestion_dismissals" USING btree ("note_id");--> statement-breakpoint
CREATE INDEX "topics_owner_idx" ON "topics" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "topics_status_idx" ON "topics" USING btree ("status");