CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`product` text NOT NULL,
	`amount` integer NOT NULL,
	`currency` text NOT NULL,
	`stripe_session_id` text,
	`email` text,
	`sign` text,
	`birth_date` text,
	`duration` text,
	`end_date` text,
	`theme` text,
	`name` text,
	`birth_time` text,
	`place` text,
	`consent_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`paid_at` integer,
	`claimed_at` integer,
	`ready_at` integer,
	`emailed_at` integer,
	`expires_at` integer,
	`purged_at` integer,
	`download_token` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_stripe_session_id_unique` ON `orders` (`stripe_session_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_download_token_unique` ON `orders` (`download_token`);