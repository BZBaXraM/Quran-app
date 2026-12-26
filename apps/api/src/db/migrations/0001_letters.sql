CREATE TABLE "letters" (
	"id" smallint PRIMARY KEY NOT NULL,
	"char" text NOT NULL,
	"name_az" text NOT NULL,
	"translit_full" text NOT NULL,
	"translit_simple" text NOT NULL,
	"is_sun" boolean NOT NULL,
	"is_heavy" boolean NOT NULL,
	"joins_left" boolean NOT NULL,
	"hint_az" text NOT NULL
);
