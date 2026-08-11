ALTER TABLE "agent_report_interpretations" ADD COLUMN "visibility" "visibility" DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD COLUMN "shared_project_id" uuid;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD COLUMN "origin" "origin" DEFAULT 'integration' NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD COLUMN "revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD COLUMN "archived_at" timestamp with time zone;