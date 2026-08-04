CREATE TYPE "public"."suggestion_destination" AS ENUM('task', 'note', 'idea', 'question', 'source', 'decision', 'project');--> statement-breakpoint
CREATE TYPE "public"."suggestion_status" AS ENUM('pending', 'accepted', 'rejected');--> statement-breakpoint
CREATE TABLE "capture_suggestions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"shared_project_id" uuid,
	"origin" "origin" DEFAULT 'ai_draft' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"capture_id" uuid NOT NULL,
	"destination_type" "suggestion_destination" NOT NULL,
	"payload" jsonb NOT NULL,
	"recommendation" text NOT NULL,
	"reason" text NOT NULL,
	"evidence" text NOT NULL,
	"effect" text NOT NULL,
	"reversal" text NOT NULL,
	"status" "suggestion_status" DEFAULT 'pending' NOT NULL,
	"editable" integer DEFAULT 1 NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "source_records" (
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
	"reference" text NOT NULL,
	"capture_id" uuid
);
--> statement-breakpoint
ALTER TABLE "decisions" ADD COLUMN "capture_id" uuid;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "capture_id" uuid;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "capture_id" uuid;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "capture_id" uuid;--> statement-breakpoint
ALTER TABLE "capture_suggestions" ADD CONSTRAINT "capture_suggestions_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capture_suggestions" ADD CONSTRAINT "capture_suggestions_capture_id_captures_id_fk" FOREIGN KEY ("capture_id") REFERENCES "public"."captures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_records" ADD CONSTRAINT "source_records_capture_id_captures_id_fk" FOREIGN KEY ("capture_id") REFERENCES "public"."captures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "capture_suggestions_capture_idx" ON "capture_suggestions" USING btree ("capture_id");--> statement-breakpoint
CREATE INDEX "capture_suggestions_owner_idx" ON "capture_suggestions" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "source_records_owner_idx" ON "source_records" USING btree ("owner_id");--> statement-breakpoint
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_capture_id_captures_id_fk" FOREIGN KEY ("capture_id") REFERENCES "public"."captures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_capture_id_captures_id_fk" FOREIGN KEY ("capture_id") REFERENCES "public"."captures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_capture_id_captures_id_fk" FOREIGN KEY ("capture_id") REFERENCES "public"."captures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_capture_id_captures_id_fk" FOREIGN KEY ("capture_id") REFERENCES "public"."captures"("id") ON DELETE set null ON UPDATE no action;