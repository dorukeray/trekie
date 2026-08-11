CREATE TYPE "public"."agent_future_item_confidence" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."agent_future_item_effort" AS ENUM('minutes', 'hours', 'days', 'weeks', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."agent_future_item_kind" AS ENUM('todo', 'expectation', 'risk', 'opportunity', 'technical_debt', 'investigation');--> statement-breakpoint
CREATE TYPE "public"."agent_future_item_resolution" AS ENUM('none', 'ignored_duplicate', 'ignored_irrelevant', 'draft', 'notification', 'proposal', 'proposal_rejected', 'proposal_accepted', 'proposal_reversed');--> statement-breakpoint
CREATE TYPE "public"."agent_future_item_status" AS ENUM('reported', 'correlated', 'proposed', 'accepted', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."agent_future_item_urgency" AS ENUM('now', 'next', 'soon', 'later', 'unspecified');--> statement-breakpoint
ALTER TYPE "public"."agent_audit_event_type" ADD VALUE 'future_item_resolved' BEFORE 'automation_rule_changed';--> statement-breakpoint
ALTER TYPE "public"."notification_action_type" ADD VALUE 'open_agent_inbox';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'agent_future_item';--> statement-breakpoint
CREATE TABLE "agent_future_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" text NOT NULL,
	"correlation_id" uuid,
	"owner_id" text NOT NULL,
	"project_id" uuid,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"shared_project_id" uuid,
	"origin" "origin" DEFAULT 'integration' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"kind" "agent_future_item_kind" NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"agent_priority" integer NOT NULL,
	"priority_rationale" text NOT NULL,
	"expected_value" text NOT NULL,
	"consequence_if_ignored" text NOT NULL,
	"urgency" "agent_future_item_urgency" NOT NULL,
	"estimated_effort" "agent_future_item_effort" NOT NULL,
	"confidence" "agent_future_item_confidence" NOT NULL,
	"status" "agent_future_item_status" DEFAULT 'reported' NOT NULL,
	"resolution" "agent_future_item_resolution" DEFAULT 'none' NOT NULL,
	"resolution_reason" text,
	"resolved_at" timestamp with time zone,
	"draft_id" uuid,
	"proposal_id" uuid,
	"notification_id" uuid
);
--> statement-breakpoint
ALTER TABLE "agent_future_items" ADD CONSTRAINT "agent_future_items_report_id_agent_work_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."agent_work_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_future_items" ADD CONSTRAINT "agent_future_items_correlation_id_agent_report_correlations_id_fk" FOREIGN KEY ("correlation_id") REFERENCES "public"."agent_report_correlations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_future_items" ADD CONSTRAINT "agent_future_items_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_future_items" ADD CONSTRAINT "agent_future_items_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_future_items" ADD CONSTRAINT "agent_future_items_draft_id_agent_report_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."agent_report_drafts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_future_items" ADD CONSTRAINT "agent_future_items_proposal_id_ai_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."ai_proposals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_future_items" ADD CONSTRAINT "agent_future_items_notification_id_notifications_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notifications"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_future_items_report_idx" ON "agent_future_items" USING btree ("report_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_future_items_owner_status_idx" ON "agent_future_items" USING btree ("owner_id","status","created_at");--> statement-breakpoint
CREATE INDEX "agent_future_items_project_idx" ON "agent_future_items" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "agent_future_items_proposal_idx" ON "agent_future_items" USING btree ("proposal_id");