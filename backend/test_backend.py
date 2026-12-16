"""
RegeneraTrack AI - Backend Test Suite

Tests database initialization, authentication, patient CRUD, clinical data,
biomarker recording, CBCT upload, AI prediction engine, analytics, settings, and medical reports.
"""

import os
from fastapi.testclient import TestClient
from sqlalchemy import inspect
from config import settings
from main import app
from database.connection import init_db, engine

# Initialize test client
client = TestClient(app)


def test_full_backend_workflow():
    print("=== Step 1: Initialize Database ===")
    if settings.DATABASE_URL.startswith("sqlite") and os.path.exists("./regeneratrack.db"):
        try:
            os.remove("./regeneratrack.db")
        except Exception:
            pass
    init_db()
    if settings.DATABASE_URL.startswith("sqlite"):
        assert os.path.exists("./regeneratrack.db"), "Database file should exist"
        print("[OK] SQLite Database initialized successfully!")
    else:
        tables = inspect(engine).get_table_names()
        assert "users" in tables and "patients" in tables, f"Expected tables in PostgreSQL/Supabase, got {tables}"
        print(f"[OK] PostgreSQL/Supabase Database initialized successfully ({len(tables)} tables)!")


    print("\n=== Step 2: Health Check ===")
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"
    print("[OK] Health check passed!")

    print("\n=== Step 3: User Registration & Login ===")
    # Register user
    reg_data = {
        "email": "dr.smith@regeneratrack.ai",
        "password": "SecurePassword123!",
        "full_name": "Dr. Jane Smith",
        "role": "doctor",
    }
    # Clean up user if already exists in test DB
    res = client.post("/api/auth/register", json=reg_data)
    if res.status_code != 201 and "already exists" in res.text:
        print("[INFO] User already registered, proceeding to login.")
    else:
        assert res.status_code == 201, f"Registration failed: {res.text}"
        user_id = res.json()["id"]
        print(f"[OK] User registered with ID: {user_id}")

    # Login user
    login_data = {
        "username": "dr.smith@regeneratrack.ai",
        "password": "SecurePassword123!",
    }
    res = client.post("/api/auth/login", data=login_data)
    assert res.status_code == 200, f"Login failed: {res.text}"
    token = res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("[OK] Logged in & received JWT bearer token!")

    # Verify /me endpoint
    res = client.get("/api/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["email"] == reg_data["email"]
    print("[OK] Auth /me endpoint validated!")

    print("\n=== Step 4: Patient Management (CRUD) ===")
    # Create Patient
    patient_payload = {
        "patient_id": "PT-2026-0001",
        "full_name": "John Doe",
        "age": 42,
        "gender": "Male",
        "date_of_birth": "1984-04-12",
        "email": "john.doe.test@example.com",
        "phone": "+1 555-0199",
        "address": "123 Healthcare Way, Boston, MA",
        "medical_history": "No systemic contraindications. Non-smoker.",
        "smoking_status": "non_smoker",
        "diabetes_status": "none",
        "blood_pressure": "120/80",
        "medications": "Multivitamins",
        "consent_given": True,
    }
    res = client.post("/api/patients/", json=patient_payload, headers=headers)
    if res.status_code != 201 and "already exists" in res.text:
        res = client.get("/api/patients/?search=PT-2026-0001", headers=headers)
        p_id = res.json()[0]["id"]
    else:
        assert res.status_code == 201, f"Patient creation failed: {res.text}"
        p_id = res.json()["id"]
    print(f"[OK] Patient created/retrieved with ID: {p_id}")

    # List Patients
    res = client.get("/api/patients/", headers=headers)
    assert res.status_code == 200
    assert len(res.json()) >= 1
    print(f"[OK] Patient list returned {len(res.json())} patient(s)")

    print("\n=== Step 5: Clinical Data Entry ===")
    clinical_payload = {
        "patient_id": p_id,
        "pocket_depth": 6.5,
        "clinical_attachment_loss": 7.0,
        "bleeding_on_probing": True,
        "plaque_index": 1.2,
        "bone_loss_percentage": 35.0,
        "tooth_mobility": 1,
        "furcation_involvement": 1,
        "tooth_number": "14",
        "notes": "Deep 3-wall intrabony defect on mesial aspect of #14.",
    }
    res = client.post("/api/clinical-data/", json=clinical_payload, headers=headers)
    assert res.status_code == 201, f"Clinical data submission failed: {res.text}"
    c_id = res.json()["id"]
    print(f"[OK] Clinical data record created with ID: {c_id}")

    print("\n=== Step 6: Biomarker Data Entry ===")
    biomarker_payload = {
        "patient_id": p_id,
        "il_6": 4.5,
        "il_1beta": 14.2,
        "tnf_alpha": 7.8,
        "mmp_8": 95.0,
        "crp": 2.1,
        "vitamin_d": 32.5,
        "hba1c": 5.6,
        "opg": 180.0,
        "rankl": 32.0,
        "notes": "Biomarker profile shows low active inflammation and favorable RANKL/OPG ratio.",
    }
    res = client.post("/api/biomarkers/", json=biomarker_payload, headers=headers)
    assert res.status_code == 201, f"Biomarker submission failed: {res.text}"
    b_id = res.json()["id"]
    print(f"[OK] Biomarker record created with ID: {b_id}")

    print("\n=== Step 7: CBCT Upload ===")
    dummy_dicom_bytes = b"DICM" + b"\x00" * 512
    files = {"file": ("patient_scan.dcm", dummy_dicom_bytes, "application/dicom")}
    data = {"patient_id": str(p_id)}
    res = client.post("/api/cbct/upload", data=data, files=files, headers=headers)
    assert res.status_code == 200, f"CBCT upload failed: {res.text}"
    saved_path = res.json()["file_path"]
    cbct_id = res.json()["id"]
    print(f"[OK] CBCT scan file uploaded and stored at: {saved_path} (ID: {cbct_id})")

    print("\n=== Step 8: AI Prediction Engine Execution ===")
    pred_req = {
        "patient_id": p_id,
        "clinical_data_id": c_id,
        "biomarker_id": b_id,
        "cbct_file_id": cbct_id,
    }
    res = client.post("/api/predictions/predict", json=pred_req, headers=headers)
    assert res.status_code == 201, f"Prediction engine failed: {res.text}"
    pred_res = res.json()
    prediction_id = pred_res["id"]
    print(f"[OK] AI Prediction generated successfully!")
    print(f"   * Success Probability: {pred_res['success_probability']}%")
    print(f"   * Risk Level: {pred_res['risk_level']}")
    print(f"   * Confidence Score: {pred_res['confidence_score']}%")
    print(f"   * Recommendation: {pred_res['treatment_recommendation']}")

    print("\n=== Step 9: Report Generation & Payload ===")
    report_req = {
        "patient_id": p_id,
        "prediction_id": prediction_id,
        "doctor_notes": "Surgical candidate for GTR with Emdogain.",
    }
    res = client.post("/api/reports/", json=report_req, headers=headers)
    assert res.status_code == 201, f"Report record creation failed: {res.text}"
    report_res = res.json()
    print(f"[OK] Medical report created with code: {report_res['report_code']}")

    res = client.get(f"/api/reports/payload/{p_id}", headers=headers)
    assert res.status_code == 200, f"Report payload generation failed: {res.text}"
    payload = res.json()
    assert payload["patient"]["full_name"] == "John Doe"
    assert payload["prediction"]["success_probability"] == pred_res["success_probability"]
    print("[OK] Clinical report payload compiled successfully!")

    print("\n=== Step 10: Analytics & Settings ===")
    res = client.get("/api/analytics/summary", headers=headers)
    assert res.status_code == 200
    print(f"[OK] Analytics summary retrieved: {res.json()['total_patients']} patient(s)")

    res = client.get("/api/settings/", headers=headers)
    assert res.status_code == 200
    print(f"[OK] App settings retrieved: {res.json()['hospital_name']}")

    print("\n==========================================")
    print("ALL BACKEND VERIFICATION TESTS PASSED PERFECTLY!")
    print("==========================================")


if __name__ == "__main__":
    test_full_backend_workflow()

