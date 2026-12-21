CREATE TABLE `devices` (
	`id` text PRIMARY KEY NOT NULL,
	`gid` text NOT NULL,
	`token` text NOT NULL,
	`label` text NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `devices_token_unique` ON `devices` (`token`);--> statement-breakpoint
CREATE TABLE `pairs` (
	`gid` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pairs_code_unique` ON `pairs` (`code`);--> statement-breakpoint
CREATE TABLE `players` (
	`race` text NOT NULL,
	`player` text NOT NULL,
	`nickname` text NOT NULL,
	`distance` integer DEFAULT 0 NOT NULL,
	`finish` integer,
	`updated` integer NOT NULL,
	PRIMARY KEY(`race`, `player`),
	FOREIGN KEY (`race`) REFERENCES `races`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_race_nickname_unique` ON `players` (`race`,`nickname`);--> statement-breakpoint
CREATE TABLE `races` (
	`id` text PRIMARY KEY NOT NULL,
	`invite` text NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`target` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `races_invite_unique` ON `races` (`invite`);--> statement-breakpoint
CREATE TABLE `snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`version` integer NOT NULL
);
