CREATE TABLE `offices` (
	`owner` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`payload` text NOT NULL,
	`modified` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `calls` (
	`bucket` text PRIMARY KEY NOT NULL,
	`requests` integer NOT NULL
);
