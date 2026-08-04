CREATE TYPE "public"."focus_session_state" AS ENUM('preparing', 'active', 'paused', 'blocked', 'closing', 'closed');--> statement-breakpoint
CREATE TYPE "public"."session_close_result" AS ENUM('completed', 'meaningful_progress', 'blocked', 'interrupted', 'stopped_intentionally');--> statement-breakpoint
CREATE TABLE "focus_sessions" (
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
	"project_id" uuid NOT NULL,
	"intended_output" text NOT NULL,
	"first_action" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"start_capacity" "plan_capacity" NOT NULL,
	"state" "focus_session_state" DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "session_closes" (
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
	"result" "session_close_result" NOT NULL,
	"progress_summary" text NOT NULL,
	"remaining_issue" text,
	"next_action" text,
	"restart_summary" text,
	CONSTRAINT "session_closes_focus_session_id_unique" UNIQUE("focus_session_id")
);
--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_closes" ADD CONSTRAINT "session_closes_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_closes" ADD CONSTRAINT "session_closes_focus_session_id_focus_sessions_id_fk" FOREIGN KEY ("focus_session_id") REFERENCES "public"."focus_sessions"("id") ON DELETE cascade ON UPDATE no action;