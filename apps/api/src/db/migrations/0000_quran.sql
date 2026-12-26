CREATE TABLE "ayah_audio" (
	"reciter_id" integer NOT NULL,
	"ayah_id" integer NOT NULL,
	"path" text NOT NULL,
	"timing" jsonb,
	CONSTRAINT "ayah_audio_reciter_id_ayah_id_pk" PRIMARY KEY("reciter_id","ayah_id")
);
--> statement-breakpoint
CREATE TABLE "ayah_translations" (
	"translation_id" integer NOT NULL,
	"ayah_id" integer NOT NULL,
	"text" text NOT NULL,
	"footnotes" text,
	CONSTRAINT "ayah_translations_translation_id_ayah_id_pk" PRIMARY KEY("translation_id","ayah_id")
);
--> statement-breakpoint
CREATE TABLE "ayahs" (
	"id" integer PRIMARY KEY NOT NULL,
	"surah_id" smallint NOT NULL,
	"number" smallint NOT NULL,
	"juz" smallint NOT NULL,
	"page" smallint NOT NULL,
	"text_uthmani" text NOT NULL,
	"text_search" text NOT NULL,
	"translit_reviewed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "ayahs_surahId_number_unique" UNIQUE("surah_id","number")
);
--> statement-breakpoint
CREATE TABLE "reciters" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "reciters_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "surahs" (
	"id" smallint PRIMARY KEY NOT NULL,
	"name_ar" text NOT NULL,
	"name_az" text NOT NULL,
	"ayah_count" smallint NOT NULL,
	"revelation" text NOT NULL,
	"bismillah" text
);
--> statement-breakpoint
CREATE TABLE "translations" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"source_url" text NOT NULL,
	CONSTRAINT "translations_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "translit_overrides" (
	"word_id" integer PRIMARY KEY NOT NULL,
	"translit_full" text NOT NULL,
	"note" text,
	"author_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "words" (
	"id" integer PRIMARY KEY NOT NULL,
	"ayah_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"text" text NOT NULL,
	"leading_mark" text,
	"trailing_mark" text,
	"translit_full" text DEFAULT '' NOT NULL,
	"translit_simple" text DEFAULT '' NOT NULL,
	CONSTRAINT "words_ayahId_position_unique" UNIQUE("ayah_id","position")
);
--> statement-breakpoint
ALTER TABLE "ayah_audio" ADD CONSTRAINT "ayah_audio_reciter_id_reciters_id_fk" FOREIGN KEY ("reciter_id") REFERENCES "public"."reciters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ayah_audio" ADD CONSTRAINT "ayah_audio_ayah_id_ayahs_id_fk" FOREIGN KEY ("ayah_id") REFERENCES "public"."ayahs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ayah_translations" ADD CONSTRAINT "ayah_translations_translation_id_translations_id_fk" FOREIGN KEY ("translation_id") REFERENCES "public"."translations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ayah_translations" ADD CONSTRAINT "ayah_translations_ayah_id_ayahs_id_fk" FOREIGN KEY ("ayah_id") REFERENCES "public"."ayahs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ayahs" ADD CONSTRAINT "ayahs_surah_id_surahs_id_fk" FOREIGN KEY ("surah_id") REFERENCES "public"."surahs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "translit_overrides" ADD CONSTRAINT "translit_overrides_word_id_words_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."words"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "words" ADD CONSTRAINT "words_ayah_id_ayahs_id_fk" FOREIGN KEY ("ayah_id") REFERENCES "public"."ayahs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ayah_audio_ayah_id_index" ON "ayah_audio" USING btree ("ayah_id");--> statement-breakpoint
CREATE INDEX "ayah_translations_ayah_id_index" ON "ayah_translations" USING btree ("ayah_id");