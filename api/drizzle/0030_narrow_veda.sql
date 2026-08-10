CREATE TYPE "public"."data_deletion_action" AS ENUM('content_soft_deleted', 'content_restored', 'content_permanently_deleted', 'account_deletion_requested', 'account_deletion_cancelled', 'account_deletion_completed', 'account_deletion_failed', 'shared_history_retained');--> statement-breakpoint
CREATE TYPE "public"."data_deletion_scope" AS ENUM('content', 'account');--> statement-breakpoint
CREATE TYPE "public"."data_deletion_status" AS ENUM('pending', 'cancelled', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."data_export_status" AS ENUM('running', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "data_deletion_audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"request_id" uuid,
	"action" "data_deletion_action" NOT NULL,
	"content_type" text,
	"content_id" text,
	"target_owner_id" text,
	"visibility" "visibility",
	"shared_project_id" uuid,
	"summary" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_deletion_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"scope" "data_deletion_scope" NOT NULL,
	"status" "data_deletion_status" DEFAULT 'pending' NOT NULL,
	"content_type" text,
	"content_id" text,
	"target_label" text NOT NULL,
	"target_owner_id" text NOT NULL,
	"target_visibility" "visibility",
	"shared_project_id" uuid,
	"previous_status" text,
	"recoverable_until" timestamp with time zone,
	"scheduled_for" timestamp with time zone,
	"progress" integer DEFAULT 0 NOT NULL,
	"error" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_exports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"format" text NOT NULL,
	"status" "data_export_status" DEFAULT 'running' NOT NULL,
	"included_object_types" jsonb NOT NULL,
	"object_counts" jsonb NOT NULL,
	"scope" jsonb NOT NULL,
	"payload" jsonb,
	"error" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "data_deletion_audit_events" ADD CONSTRAINT "data_deletion_audit_events_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_deletion_audit_events" ADD CONSTRAINT "data_deletion_audit_events_request_id_data_deletion_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."data_deletion_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_deletion_requests" ADD CONSTRAINT "data_deletion_requests_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_exports" ADD CONSTRAINT "data_exports_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_deletion_audit_owner_created_idx" ON "data_deletion_audit_events" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "data_deletion_audit_request_idx" ON "data_deletion_audit_events" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "data_deletion_audit_target_idx" ON "data_deletion_audit_events" USING btree ("content_type","content_id");--> statement-breakpoint
CREATE INDEX "data_deletion_requests_owner_requested_idx" ON "data_deletion_requests" USING btree ("owner_id","requested_at");--> statement-breakpoint
CREATE INDEX "data_deletion_requests_target_idx" ON "data_deletion_requests" USING btree ("content_type","content_id");--> statement-breakpoint
CREATE INDEX "data_exports_owner_requested_idx" ON "data_exports" USING btree ("owner_id","requested_at");