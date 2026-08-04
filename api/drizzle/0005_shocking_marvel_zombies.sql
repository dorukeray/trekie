CREATE TYPE "public"."blocker_status" AS ENUM('open', 'resolved', 'accepted_as_limitation');--> statement-breakpoint
CREATE TYPE "public"."blocker_type" AS ENUM('dependency', 'missing-information', 'technical', 'decision', 'access', 'environment', 'unclear-scope');--> statement-breakpoint
CREATE TABLE "blockers" (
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
	"focus_session_id" uuid NOT NULL,
	"type" "blocker_type" NOT NULL,
	"description" text,
	"intervention" text,
	"expected_effect" text,
	"prior_action" text,
	"status" "blocker_status" DEFAULT 'open' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD COLUMN "current_action" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "blockers" ADD CONSTRAINT "blockers_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blockers" ADD CONSTRAINT "blockers_focus_session_id_focus_sessions_id_fk" FOREIGN KEY ("focus_session_id") REFERENCES "public"."focus_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "blockers_session_idx" ON "blockers" USING btree ("focus_session_id");--> statement-breakpoint
CREATE INDEX "blockers_owner_idx" ON "blockers" USING btree ("owner_id");