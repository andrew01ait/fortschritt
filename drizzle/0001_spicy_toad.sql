CREATE TABLE `race_series` (
	`race` text PRIMARY KEY NOT NULL,
	`last_day` text,
	FOREIGN KEY (`race`) REFERENCES `races`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `round_scores` (
	`race` text NOT NULL,
	`round_start` text NOT NULL,
	`player` text NOT NULL,
	`distance` integer NOT NULL,
	`finish` integer,
	`updated` integer NOT NULL,
	PRIMARY KEY(`race`, `round_start`, `player`),
	FOREIGN KEY (`race`,`player`) REFERENCES `players`(`race`,`player`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `players` ADD `joined_round` text;--> statement-breakpoint
ALTER TABLE `players` ADD `continuing_from` text;