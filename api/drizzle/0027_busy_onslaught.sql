CREATE TYPE "public"."checkout_status" AS ENUM('created', 'failed', 'succeeded', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."commercial_entitlement_status" AS ENUM('trial_active', 'trial_expired', 'subscription_active', 'subscription_cancelled');--> statement-breakpoint
CREATE TYPE "public"."commercial_plan_interval" AS ENUM('monthly', 'annual');--> statement-breakpoint
CREATE TABLE "checkout_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"entitlement_id" uuid NOT NULL,
	"plan_interval" "commercial_plan_interval" NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"status" "checkout_status" DEFAULT 'created' NOT NULL,
	"idempotency_key" text NOT NULL,
	"return_to" text DEFAULT '/today' NOT NULL,
	"failure_message" text,
	"receipt_number" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "commercial_entitlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"eligible" integer DEFAULT 1 NOT NULL,
	"status" "commercial_entitlement_status" DEFAULT 'trial_active' NOT NULL,
	"trial_started_at" timestamp with time zone,
	"trial_ends_at" timestamp with time zone,
	"plan_interval" "commercial_plan_interval",
	"amount_cents" integer,
	"currency" text DEFAULT 'USD' NOT NULL,
	"subscription_started_at" timestamp with time zone,
	"current_period_ends_at" timestamp with time zone,
	"cancel_at_period_end" integer DEFAULT 0 NOT NULL,
	"cancelled_at" timestamp with time zone,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checkout_sessions" ADD CONSTRAINT "checkout_sessions_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkout_sessions" ADD CONSTRAINT "checkout_sessions_entitlement_id_commercial_entitlements_id_fk" FOREIGN KEY ("entitlement_id") REFERENCES "public"."commercial_entitlements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commercial_entitlements" ADD CONSTRAINT "commercial_entitlements_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "checkout_sessions_owner_idempotency_unique" ON "checkout_sessions" USING btree ("owner_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "checkout_sessions_owner_idx" ON "checkout_sessions" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "commercial_entitlements_owner_unique" ON "commercial_entitlements" USING btree ("owner_id");