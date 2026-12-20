DROP INDEX "orders_stripe_session_id_unique";--> statement-breakpoint
DROP INDEX "orders_download_token_unique";--> statement-breakpoint
ALTER TABLE `orders` ALTER COLUMN "consent_at" TO "consent_at" integer;--> statement-breakpoint
CREATE UNIQUE INDEX `orders_stripe_session_id_unique` ON `orders` (`stripe_session_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_download_token_unique` ON `orders` (`download_token`);--> statement-breakpoint
ALTER TABLE `orders` ADD `kind` text DEFAULT 'digital' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `frame` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `ship_country` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `shipping_amount` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `shipping` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `asset_token` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `callback_token` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `pod_provider` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `pod_order_id` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `pod_stage` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `pod_issues` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `carrier` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `tracking_number` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `tracking_url` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `submitted_at` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `shipped_at` integer;
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_asset_token_unique` ON `orders` (`asset_token`);
