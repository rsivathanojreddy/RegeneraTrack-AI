-- RegeneraTrack AI — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Apply via Supabase MCP `apply_migration` or Supabase Dashboard SQL Editor.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  auth_user_id UUID UNIQUE,
  email VARCHAR(255) UNIQUE NOT NULL,
  hashed_password VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'doctor',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patients (
  id SERIAL PRIMARY KEY,
  patient_id VARCHAR(50) UNIQUE NOT NULL,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  auth_user_id UUID DEFAULT auth.uid(),
  full_name VARCHAR(255) NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 0 AND age <= 120),
  gender VARCHAR(20) NOT NULL,
  date_of_birth VARCHAR(10) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(30),
  address TEXT,
  medical_history TEXT,
  smoking_status VARCHAR(50) NOT NULL DEFAULT 'non_smoker',
  diabetes_status VARCHAR(50) NOT NULL DEFAULT 'none',
  blood_pressure VARCHAR(50) NOT NULL DEFAULT '120/80',
  medications TEXT,
  consent_given BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clinical_data (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  pocket_depth DOUBLE PRECISION,
  clinical_attachment_loss DOUBLE PRECISION,
  bleeding_on_probing BOOLEAN NOT NULL DEFAULT FALSE,
  plaque_index DOUBLE PRECISION,
  bone_loss_percentage DOUBLE PRECISION,
  tooth_mobility INTEGER NOT NULL DEFAULT 0,
  furcation_involvement INTEGER NOT NULL DEFAULT 0,
  keratinized_tissue_width DOUBLE PRECISION,
  defect_type VARCHAR(100),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS biomarkers (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  il_6 DOUBLE PRECISION,
  il_1beta DOUBLE PRECISION,
  tnf_alpha DOUBLE PRECISION,
  mmp_8 DOUBLE PRECISION,
  crp DOUBLE PRECISION,
  vitamin_d DOUBLE PRECISION,
  hba1c DOUBLE PRECISION,
  osteoprotegerin_opg DOUBLE PRECISION,
  rankl DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cbct_files (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  filename VARCHAR(255) NOT NULL,
  file_path VARCHAR(512) NOT NULL,
  file_type VARCHAR(50) NOT NULL,
  file_size INTEGER NOT NULL,
  preprocessing_status VARCHAR(50) NOT NULL DEFAULT 'enhanced',
  dimensions VARCHAR(100),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS predictions (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  cbct_file_id INTEGER REFERENCES cbct_files(id) ON DELETE SET NULL,
  clinical_data_id INTEGER REFERENCES clinical_data(id) ON DELETE SET NULL,
  biomarker_id INTEGER REFERENCES biomarkers(id) ON DELETE SET NULL,
  success_probability DOUBLE PRECISION NOT NULL,
  risk_level VARCHAR(50) NOT NULL,
  confidence_score DOUBLE PRECISION NOT NULL,
  predicted_bone_regeneration_mm DOUBLE PRECISION NOT NULL,
  healing_score DOUBLE PRECISION NOT NULL,
  treatment_recommendation TEXT NOT NULL,
  feature_contributions_json JSONB,
  model_badge VARCHAR(100) NOT NULL DEFAULT 'RegeneraTrack Hybrid Fusion Model v2.5',
  predicted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  prediction_id INTEGER NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
  report_code VARCHAR(100) UNIQUE NOT NULL,
  doctor_notes TEXT,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_email VARCHAR(255),
  action VARCHAR(255) NOT NULL,
  resource VARCHAR(255) NOT NULL,
  ip_address VARCHAR(100),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id SERIAL PRIMARY KEY,
  hospital_name VARCHAR(255) NOT NULL DEFAULT 'RegeneraTrack Dental Medical Center',
  ai_risk_threshold DOUBLE PRECISION NOT NULL DEFAULT 70.0,
  notification_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common clinical queries and RLS policy lookups
CREATE INDEX IF NOT EXISTS idx_patients_owner_id ON patients(owner_id);
CREATE INDEX IF NOT EXISTS idx_patients_auth_user_id ON patients(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_clinical_patient_id ON clinical_data(patient_id);
CREATE INDEX IF NOT EXISTS idx_biomarkers_patient_id ON biomarkers(patient_id);
CREATE INDEX IF NOT EXISTS idx_cbct_patient_id ON cbct_files(patient_id);
CREATE INDEX IF NOT EXISTS idx_predictions_patient_id ON predictions(patient_id);
CREATE INDEX IF NOT EXISTS idx_predictions_cbct_file_id ON predictions(cbct_file_id);
CREATE INDEX IF NOT EXISTS idx_predictions_clinical_data_id ON predictions(clinical_data_id);
CREATE INDEX IF NOT EXISTS idx_predictions_biomarker_id ON predictions(biomarker_id);
CREATE INDEX IF NOT EXISTS idx_reports_patient_id ON reports(patient_id);
CREATE INDEX IF NOT EXISTS idx_reports_prediction_id ON reports(prediction_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);

-- Enable Row Level Security (RLS) on all public tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE biomarkers ENABLE ROW LEVEL SECURITY;
ALTER TABLE cbct_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

-- Users: users can only read their own profile row
DROP POLICY IF EXISTS "users_read_own" ON users;
CREATE POLICY "users_read_own" ON users
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = auth_user_id OR (select auth.email()) = email);

-- Patients: scoped strictly to owner auth_user_id (with explicit USING and WITH CHECK)
DROP POLICY IF EXISTS "patients_authenticated_rw" ON patients;
DROP POLICY IF EXISTS "patients_select_own" ON patients;
CREATE POLICY "patients_select_own" ON patients
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = auth_user_id);

DROP POLICY IF EXISTS "patients_insert_own" ON patients;
CREATE POLICY "patients_insert_own" ON patients
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = auth_user_id);

DROP POLICY IF EXISTS "patients_update_own" ON patients;
CREATE POLICY "patients_update_own" ON patients
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = auth_user_id)
  WITH CHECK ((select auth.uid()) = auth_user_id);

DROP POLICY IF EXISTS "patients_delete_own" ON patients;
CREATE POLICY "patients_delete_own" ON patients
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = auth_user_id);

-- Clinical data scoped through parent patient ownership
DROP POLICY IF EXISTS "clinical_authenticated_rw" ON clinical_data;
DROP POLICY IF EXISTS "clinical_select_own" ON clinical_data;
CREATE POLICY "clinical_select_own" ON clinical_data
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = clinical_data.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "clinical_insert_own" ON clinical_data;
CREATE POLICY "clinical_insert_own" ON clinical_data
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM patients p WHERE p.id = clinical_data.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "clinical_update_own" ON clinical_data;
CREATE POLICY "clinical_update_own" ON clinical_data
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = clinical_data.patient_id AND p.auth_user_id = (select auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM patients p WHERE p.id = clinical_data.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "clinical_delete_own" ON clinical_data;
CREATE POLICY "clinical_delete_own" ON clinical_data
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = clinical_data.patient_id AND p.auth_user_id = (select auth.uid())));

-- Biomarkers scoped through parent patient ownership
DROP POLICY IF EXISTS "biomarkers_authenticated_rw" ON biomarkers;
DROP POLICY IF EXISTS "biomarkers_select_own" ON biomarkers;
CREATE POLICY "biomarkers_select_own" ON biomarkers
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = biomarkers.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "biomarkers_insert_own" ON biomarkers;
CREATE POLICY "biomarkers_insert_own" ON biomarkers
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM patients p WHERE p.id = biomarkers.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "biomarkers_update_own" ON biomarkers;
CREATE POLICY "biomarkers_update_own" ON biomarkers
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = biomarkers.patient_id AND p.auth_user_id = (select auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM patients p WHERE p.id = biomarkers.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "biomarkers_delete_own" ON biomarkers;
CREATE POLICY "biomarkers_delete_own" ON biomarkers
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = biomarkers.patient_id AND p.auth_user_id = (select auth.uid())));

-- CBCT files scoped through parent patient ownership
DROP POLICY IF EXISTS "cbct_authenticated_rw" ON cbct_files;
DROP POLICY IF EXISTS "cbct_select_own" ON cbct_files;
CREATE POLICY "cbct_select_own" ON cbct_files
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = cbct_files.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "cbct_insert_own" ON cbct_files;
CREATE POLICY "cbct_insert_own" ON cbct_files
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM patients p WHERE p.id = cbct_files.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "cbct_delete_own" ON cbct_files;
CREATE POLICY "cbct_delete_own" ON cbct_files
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = cbct_files.patient_id AND p.auth_user_id = (select auth.uid())));

-- Predictions scoped through parent patient ownership
DROP POLICY IF EXISTS "predictions_authenticated_rw" ON predictions;
DROP POLICY IF EXISTS "predictions_select_own" ON predictions;
CREATE POLICY "predictions_select_own" ON predictions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = predictions.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "predictions_insert_own" ON predictions;
CREATE POLICY "predictions_insert_own" ON predictions
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM patients p WHERE p.id = predictions.patient_id AND p.auth_user_id = (select auth.uid())));

-- Reports scoped through parent patient ownership
DROP POLICY IF EXISTS "reports_authenticated_rw" ON reports;
DROP POLICY IF EXISTS "reports_select_own" ON reports;
CREATE POLICY "reports_select_own" ON reports
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM patients p WHERE p.id = reports.patient_id AND p.auth_user_id = (select auth.uid())));

DROP POLICY IF EXISTS "reports_insert_own" ON reports;
CREATE POLICY "reports_insert_own" ON reports
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM patients p WHERE p.id = reports.patient_id AND p.auth_user_id = (select auth.uid())));

-- Audit logs: read-only for Supabase app_metadata admins (service_role bypasses RLS for backend logging)
DROP POLICY IF EXISTS "audit_logs_admin_read" ON audit_logs;
CREATE POLICY "audit_logs_admin_read" ON audit_logs
  FOR SELECT TO authenticated
  USING ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- Settings: read-only for authenticated users
DROP POLICY IF EXISTS "settings_authenticated_read" ON settings;
CREATE POLICY "settings_authenticated_read" ON settings
  FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);
