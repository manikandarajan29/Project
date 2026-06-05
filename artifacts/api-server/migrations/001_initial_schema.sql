-- Aerotrust Database Schema for Supabase
-- Execute this SQL in Supabase SQL Editor to set up the database
-- This schema matches the Drizzle ORM definitions

-- ============================================================================
-- Extensions (required for UUID and other features)
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- DRONES TABLE
-- Stores information about each drone in the fleet
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.drones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hardware_tpm_id TEXT,
  model_type TEXT NOT NULL,
  assigned_operator_id TEXT,
  registration_status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- FLIGHT SESSIONS TABLE
-- Tracks flight sessions for each drone
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.flight_sessions (
  id SERIAL PRIMARY KEY,
  drone_id UUID NOT NULL REFERENCES public.drones(id) ON DELETE CASCADE,
  scheduled_start TIMESTAMP WITH TIME ZONE,
  actual_start TIMESTAMP WITH TIME ZONE,
  actual_end TIMESTAMP WITH TIME ZONE,
  status_state TEXT NOT NULL DEFAULT 'SCHEDULED',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- TELEMETRY LOGS TABLE
-- Stores historical telemetry data from drones
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.telemetry_logs (
  id SERIAL PRIMARY KEY,
  flight_session_id INTEGER NOT NULL REFERENCES public.flight_sessions(id) ON DELETE CASCADE,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  latitude NUMERIC(12, 8) NOT NULL,
  longitude NUMERIC(12, 8) NOT NULL,
  altitude_gps NUMERIC(8, 2),
  accel_x NUMERIC(8, 4),
  accel_y NUMERIC(8, 4),
  accel_z NUMERIC(8, 4),
  crypto_nonce BIGINT,
  is_valid_physics BOOLEAN NOT NULL DEFAULT true,
  anomaly_score NUMERIC(5, 4),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SECURITY ALERTS TABLE
-- Tracks security events and hijack attempts
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.security_alerts (
  id SERIAL PRIMARY KEY,
  drone_id UUID NOT NULL REFERENCES public.drones(id) ON DELETE CASCADE,
  session_id INTEGER,
  alert_type TEXT NOT NULL,
  severity TEXT NOT NULL,
  message TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES for Performance
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_drones_model_type ON public.drones(model_type);
CREATE INDEX IF NOT EXISTS idx_drones_registration_status ON public.drones(registration_status);

CREATE INDEX IF NOT EXISTS idx_flight_sessions_drone_id ON public.flight_sessions(drone_id);
CREATE INDEX IF NOT EXISTS idx_flight_sessions_status ON public.flight_sessions(status_state);

CREATE INDEX IF NOT EXISTS idx_telemetry_logs_flight_session_id ON public.telemetry_logs(flight_session_id);
CREATE INDEX IF NOT EXISTS idx_telemetry_logs_timestamp ON public.telemetry_logs(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_security_alerts_drone_id ON public.security_alerts(drone_id);
CREATE INDEX IF NOT EXISTS idx_security_alerts_severity ON public.security_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_security_alerts_resolved ON public.security_alerts(resolved);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS) - Optional but Recommended
-- ============================================================================
ALTER TABLE public.drones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flight_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telemetry_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_alerts ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all data
DROP POLICY IF EXISTS "Enable read for authenticated" ON public.drones;
CREATE POLICY "Enable read for authenticated"
ON public.drones FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Enable read for authenticated" ON public.flight_sessions;
CREATE POLICY "Enable read for authenticated"
ON public.flight_sessions FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Enable read for authenticated" ON public.telemetry_logs;
CREATE POLICY "Enable read for authenticated"
ON public.telemetry_logs FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Enable read for authenticated" ON public.security_alerts;
CREATE POLICY "Enable read for authenticated"
ON public.security_alerts FOR SELECT
TO authenticated
USING (true);
