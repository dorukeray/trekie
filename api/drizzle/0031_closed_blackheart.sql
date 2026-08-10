CREATE TYPE "public"."notification_action_type" AS ENUM('open_today', 'review_conflict', 'rebuild_today');--> statement-breakpoint
CREATE TYPE "public"."notification_delivery_mode" AS ENUM('contextual', 'batched');--> statement-breakpoint
CREATE TYPE "public"."notification_event_type" AS ENUM('scheduled', 'delivered', 'suppressed', 'acted', 'dismissed', 'expired');--> statement-breakpoint
CREATE TYPE "public"."notification_priority" AS ENUM('consequential', 'low');--> statement-breakpoint
CREATE TYPE "public"."notification_status" AS ENUM('scheduled', 'delivered', 'acted', 'dismissed', 'expired');--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('fixed_event', 'required_departure', 'plan_conflict', 'impossible_plan', 'low_priority');--> statement-breakpoint
CREATE TABLE "notification_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"notification_id" uuid NOT NULL,
	"event_type" "notification_event_type" NOT NULL,
	"detail" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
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
	"type" "notification_type" NOT NULL,
	"priority" "notification_priority" NOT NULL,
	"status" "notification_status" DEFAULT 'scheduled' NOT NULL,
	"title" text NOT NULL,
	"reason" text NOT NULL,
	"source_type" text NOT NULL,
	"source_id" text NOT NULL,
	"source_label" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"target_label" text NOT NULL,
	"action_type" "notification_action_type" NOT NULL,
	"action_label" text NOT NULL,
	"action_href" text NOT NULL,
	"delivery_mode" "notification_delivery_mode" DEFAULT 'contextual' NOT NULL,
	"delivery_note" text NOT NULL,
	"scheduled_for" timestamp with time zone NOT NULL,
	"delivered_at" timestamp with time zone,
	"acted_at" timestamp with time zone,
	"dismissed_at" timestamp with time zone,
	"dismissal_reason" text,
	"dismissal_count" integer DEFAULT 0 NOT NULL,
	"equivalent_group_key" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"batch_key" text,
	"plan_id" uuid,
	"plan_revision" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"expired_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "notification_events" ADD CONSTRAINT "notification_events_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_events" ADD CONSTRAINT "notification_events_notification_id_notifications_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notification_events_owner_created_idx" ON "notification_events" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "notification_events_notification_idx" ON "notification_events" USING btree ("notification_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_owner_dedupe_unique" ON "notifications" USING btree ("owner_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "notifications_owner_status_idx" ON "notifications" USING btree ("owner_id","status");--> statement-breakpoint
CREATE INDEX "notifications_owner_scheduled_idx" ON "notifications" USING btree ("owner_id","scheduled_for");--> statement-breakpoint
CREATE INDEX "notifications_owner_group_idx" ON "notifications" USING btree ("owner_id","equivalent_group_key");--> statement-breakpoint
CREATE INDEX "notifications_plan_idx" ON "notifications" USING btree ("plan_id");