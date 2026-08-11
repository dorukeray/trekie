CREATE TYPE "public"."agent_automation_rule" AS ENUM('append_activity', 'update_last_progress', 'link_evidence', 'create_draft');--> statement-breakpoint
CREATE TYPE "public"."agent_correlation_kind" AS ENUM('matched', 'candidates', 'unmatched');--> statement-breakpoint
CREATE TYPE "public"."agent_draft_status" AS ENUM('draft', 'discarded');--> statement-breakpoint
CREATE TYPE "public"."agent_interpretation_kind" AS ENUM('pending', 'unmatched', 'applied', 'proposed', 'draft', 'preserved');--> statement-breakpoint
ALTER TYPE "public"."activity_entry_type" ADD VALUE 'agent_report';--> statement-breakpoint
ALTER TYPE "public"."agent_audit_event_type" ADD VALUE 'correlation_created';--> statement-breakpoint
ALTER TYPE "public"."agent_audit_event_type" ADD VALUE 'interpretation_created';--> statement-breakpoint
ALTER TYPE "public"."agent_audit_event_type" ADD VALUE 'low_risk_applied';--> statement-breakpoint
ALTER TYPE "public"."agent_audit_event_type" ADD VALUE 'proposal_created';--> statement-breakpoint
ALTER TYPE "public"."agent_audit_event_type" ADD VALUE 'automation_rule_changed';--> statement-breakpoint
ALTER TYPE "public"."agent_audit_event_type" ADD VALUE 'unmatched_recovered';--> statement-breakpoint
CREATE TABLE "agent_automation_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"rule" "agent_automation_rule" NOT NULL,
	"enabled" integer DEFAULT 0 NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_report_correlations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" text NOT NULL,
	"owner_id" text NOT NULL,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"shared_project_id" uuid,
	"origin" "origin" DEFAULT 'integration' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" "agent_correlation_kind" NOT NULL,
	"project_id" uuid,
	"candidate_project_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"reason" text NOT NULL,
	"supersedes_id" uuid
);
--> statement-breakpoint
CREATE TABLE "agent_report_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" text NOT NULL,
	"interpretation_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"project_id" uuid NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"status" "agent_draft_status" DEFAULT 'draft' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_report_evidence_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" text NOT NULL,
	"interpretation_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"project_id" uuid NOT NULL,
	"reference" text NOT NULL,
	"evidence_type" text NOT NULL,
	"summary" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_report_interpretations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" text NOT NULL,
	"owner_id" text NOT NULL,
	"correlation_id" uuid,
	"project_id" uuid,
	"kind" "agent_interpretation_kind" NOT NULL,
	"automation_rule" "agent_automation_rule",
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"recommendation" text NOT NULL,
	"reason" text NOT NULL,
	"evidence" text NOT NULL,
	"effect" text NOT NULL,
	"reversal" text NOT NULL,
	"evidence_refs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"payload" jsonb,
	"proposal_id" uuid,
	"activity_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_proposals" ADD COLUMN "source_report_id" text;--> statement-breakpoint
ALTER TABLE "project_activity" ADD COLUMN "source_report_id" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "last_progress_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "last_progress_summary" text;--> statement-breakpoint
ALTER TABLE "agent_automation_settings" ADD CONSTRAINT "agent_automation_settings_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_correlations" ADD CONSTRAINT "agent_report_correlations_report_id_agent_work_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."agent_work_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_correlations" ADD CONSTRAINT "agent_report_correlations_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_correlations" ADD CONSTRAINT "agent_report_correlations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_drafts" ADD CONSTRAINT "agent_report_drafts_report_id_agent_work_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."agent_work_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_drafts" ADD CONSTRAINT "agent_report_drafts_interpretation_id_agent_report_interpretations_id_fk" FOREIGN KEY ("interpretation_id") REFERENCES "public"."agent_report_interpretations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_drafts" ADD CONSTRAINT "agent_report_drafts_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_drafts" ADD CONSTRAINT "agent_report_drafts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_evidence_links" ADD CONSTRAINT "agent_report_evidence_links_report_id_agent_work_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."agent_work_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_evidence_links" ADD CONSTRAINT "agent_report_evidence_links_interpretation_id_agent_report_interpretations_id_fk" FOREIGN KEY ("interpretation_id") REFERENCES "public"."agent_report_interpretations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_evidence_links" ADD CONSTRAINT "agent_report_evidence_links_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_evidence_links" ADD CONSTRAINT "agent_report_evidence_links_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD CONSTRAINT "agent_report_interpretations_report_id_agent_work_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."agent_work_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD CONSTRAINT "agent_report_interpretations_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD CONSTRAINT "agent_report_interpretations_correlation_id_agent_report_correlations_id_fk" FOREIGN KEY ("correlation_id") REFERENCES "public"."agent_report_correlations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD CONSTRAINT "agent_report_interpretations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD CONSTRAINT "agent_report_interpretations_proposal_id_ai_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."ai_proposals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_report_interpretations" ADD CONSTRAINT "agent_report_interpretations_activity_id_project_activity_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."project_activity"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agent_automation_settings_owner_rule_unique" ON "agent_automation_settings" USING btree ("owner_id","rule");--> statement-breakpoint
CREATE INDEX "agent_automation_settings_owner_idx" ON "agent_automation_settings" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "agent_report_correlations_report_idx" ON "agent_report_correlations" USING btree ("report_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_report_correlations_owner_idx" ON "agent_report_correlations" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_report_correlations_project_idx" ON "agent_report_correlations" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "agent_report_drafts_owner_idx" ON "agent_report_drafts" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_report_drafts_project_idx" ON "agent_report_drafts" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "agent_report_evidence_links_report_idx" ON "agent_report_evidence_links" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "agent_report_evidence_links_project_idx" ON "agent_report_evidence_links" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "agent_report_interpretations_report_idx" ON "agent_report_interpretations" USING btree ("report_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_report_interpretations_owner_idx" ON "agent_report_interpretations" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "agent_report_interpretations_project_idx" ON "agent_report_interpretations" USING btree ("project_id");--> statement-breakpoint
ALTER TABLE "project_activity" ADD CONSTRAINT "project_activity_source_report_id_agent_work_reports_id_fk" FOREIGN KEY ("source_report_id") REFERENCES "public"."agent_work_reports"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_proposals_source_report_idx" ON "ai_proposals" USING btree ("source_report_id");--> statement-breakpoint
CREATE INDEX "project_activity_source_report_idx" ON "project_activity" USING btree ("source_report_id");