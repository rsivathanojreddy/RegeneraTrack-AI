import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export const isSupabaseConfigured = () => Boolean(supabase);

export async function getSupabasePatients() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("patients")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getSupabasePatientById(id) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("patients")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createSupabasePatient(patientData) {
  if (!supabase) return null;
  const payload = {
    patient_id: patientData.patientId || patientData.patient_id,
    full_name: patientData.fullName || patientData.full_name,
    age: Number(patientData.age),
    gender: patientData.gender,
    date_of_birth: patientData.dateOfBirth || patientData.date_of_birth || "1985-01-01",
    email: patientData.email || null,
    phone: patientData.phone || null,
    address: patientData.address || null,
    medical_history: patientData.medicalHistory || patientData.medical_history || null,
    smoking_status: patientData.smokingStatus || patientData.smoking_status || "non_smoker",
    diabetes_status: patientData.diabetesStatus || patientData.diabetes_status || "none",
    blood_pressure: patientData.bloodPressure || patientData.blood_pressure || "120/80",
    medications: patientData.medications || null,
    consent_given: patientData.consentGiven ?? patientData.consent_given ?? true,
  };
  const { data, error } = await supabase.from("patients").insert(payload).select().single();
  if (error) throw error;
  return data;
}
