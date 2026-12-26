-- Habitat schema generated from frontend/web/tables/*.csv

BEGIN;

CREATE TABLE IF NOT EXISTS "users" (
  "user_id" TEXT NOT NULL,
  "full_name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "password_hash" TEXT NOT NULL,
  PRIMARY KEY ("user_id")
);

CREATE TABLE IF NOT EXISTS "homes" (
  "home_id" TEXT NOT NULL,
  "owner_user_id" TEXT NOT NULL,
  "location_label" TEXT,
  PRIMARY KEY ("home_id"),
  FOREIGN KEY ("owner_user_id") REFERENCES "users"("user_id")
);

CREATE TABLE IF NOT EXISTS "rooms" (
  "room_id" TEXT NOT NULL,
  "home_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  PRIMARY KEY ("room_id"),
  FOREIGN KEY ("home_id") REFERENCES "homes"("home_id")
);

CREATE TABLE IF NOT EXISTS "user_preferences" (
  "user_id" TEXT NOT NULL,
  "environmental_alerts" BOOLEAN NOT NULL,
  "daily_summary" BOOLEAN NOT NULL,
  "product_tips" BOOLEAN NOT NULL,
  "temperature_unit" TEXT NOT NULL,
  "time_zone" TEXT NOT NULL,
  PRIMARY KEY ("user_id"),
  FOREIGN KEY ("user_id") REFERENCES "users"("user_id")
);

CREATE TABLE IF NOT EXISTS "devices" (
  "serial_number" TEXT NOT NULL,
  "room_id" TEXT NOT NULL,
  "device_name" TEXT NOT NULL,
  "model" TEXT,
  "status" TEXT NOT NULL,
  "battery_percent" INTEGER,
  PRIMARY KEY ("serial_number"),
  FOREIGN KEY ("room_id") REFERENCES "rooms"("room_id")
);

CREATE TABLE IF NOT EXISTS "sensor_sources" (
  "device_serial_number" TEXT NOT NULL,
  "endpoint_url" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "last_polled_at" TIMESTAMPTZ,
  "last_error" TEXT,
  PRIMARY KEY ("device_serial_number"),
  FOREIGN KEY ("device_serial_number") REFERENCES "devices"("serial_number")
);

CREATE TABLE IF NOT EXISTS "sensor_readings" (
  "device_serial_number" TEXT NOT NULL,
  "recorded_at" TIMESTAMPTZ NOT NULL,
  "air_quality_aqi" DOUBLE PRECISION,
  "temperature_c" DOUBLE PRECISION,
  "humidity_percent" DOUBLE PRECISION,
  "co2_ppm" INTEGER,
  "air_adc" INTEGER,
  "gas_adc" INTEGER,
  "noise_adc" INTEGER,
  "flame_detected" BOOLEAN,
  "dht_error" BOOLEAN,
  PRIMARY KEY ("device_serial_number", "recorded_at"),
  FOREIGN KEY ("device_serial_number") REFERENCES "devices"("serial_number")
);

CREATE TABLE IF NOT EXISTS "schedules" (
  "schedule_id" TEXT NOT NULL,
  "home_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "description" TEXT,
  "recurrence" TEXT NOT NULL,
  "scheduled_time" TIME,
  "enabled" BOOLEAN NOT NULL,
  PRIMARY KEY ("schedule_id"),
  FOREIGN KEY ("home_id") REFERENCES "homes"("home_id")
);

CREATE TABLE IF NOT EXISTS "activity_events" (
  "event_id" TEXT NOT NULL,
  "room_id" TEXT,
  "device_serial_number" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" TEXT NOT NULL,
  "occurred_at" TIMESTAMPTZ NOT NULL,
  PRIMARY KEY ("event_id"),
  FOREIGN KEY ("room_id") REFERENCES "rooms"("room_id"),
  FOREIGN KEY ("device_serial_number") REFERENCES "devices"("serial_number")
);

CREATE TABLE IF NOT EXISTS "suggestions" (
  "suggestion_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" TEXT,
  "recommended_room" TEXT,
  "tag" TEXT,
  "description" TEXT NOT NULL,
  PRIMARY KEY ("suggestion_id")
);

CREATE TABLE IF NOT EXISTS "saved_suggestions" (
  "user_id" TEXT NOT NULL,
  "suggestion_id" TEXT NOT NULL,
  PRIMARY KEY ("user_id", "suggestion_id"),
  FOREIGN KEY ("user_id") REFERENCES "users"("user_id"),
  FOREIGN KEY ("suggestion_id") REFERENCES "suggestions"("suggestion_id")
);

CREATE TABLE IF NOT EXISTS "wellness_checkins" (
  "user_id" TEXT NOT NULL,
  "mood" TEXT NOT NULL,
  PRIMARY KEY ("user_id"),
  FOREIGN KEY ("user_id") REFERENCES "users"("user_id")
);

CREATE TABLE IF NOT EXISTS "app_state" (
  "home_id" TEXT NOT NULL,
  "key_name" TEXT NOT NULL,
  "value_json" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY ("home_id", "key_name")
);

COMMIT;
