# RegeneraTrack AI – Architecture

## System Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Frontend (React)                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐ │
│  │  Login   │ │Dashboard │ │ Patient  │ │Settings│ │
│  │  Page    │ │  Page    │ │  Pages   │ │  Page  │ │
│  └──────────┘ └──────────┘ └──────────┘ └────────┘ │
│  ┌──────────────────────────────────────────────────┐│
│  │            Shared Components                      ││
│  │  Sidebar │ Layout │ Card │ Button │ InputField   ││
│  └──────────────────────────────────────────────────┘│
└─────────────────────┬───────────────────────────────┘
                      │ HTTP / REST API (Axios)
┌─────────────────────▼───────────────────────────────┐
│                 Backend (FastAPI)                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│  │   Auth   │ │ Patient  │ │  CBCT    │            │
│  │  Routes  │ │  Routes  │ │  Routes  │            │
│  ├──────────┤ ├──────────┤ ├──────────┤            │
│  │Biomarker │ │Prediction│ │  Report  │            │
│  │  Routes  │ │  Routes  │ │  Routes  │            │
│  └──────────┘ └──────────┘ └──────────┘            │
│  ┌──────────────────────────────────────────────────┐│
│  │              AI/ML Pipeline                       ││
│  │  CBCT Preprocessing → CNN → Fusion → Prediction  ││
│  └──────────────────────────────────────────────────┘│
└─────────────────────┬───────────────────────────────┘
                      │ SQLAlchemy ORM
┌─────────────────────▼───────────────────────────────┐
│              Database (SQLite / PostgreSQL)           │
│  ┌────────┐ ┌──────────┐ ┌────────────┐            │
│  │ users  │ │ patients │ │clinical_data│            │
│  ├────────┤ ├──────────┤ ├────────────┤            │
│  │biomarkers│ │predictions│              │            │
│  └────────┘ └──────────┘                            │
└─────────────────────────────────────────────────────┘
```

## AI Workflow

```
CBCT Image → Preprocessing → CNN Feature Extraction
                                        ↓
Clinical Parameters ──────────→ Fusion Layer → Prediction
                                        ↑
Biomarker Data ───────────────→ Feature Vector
                                        ↓
                              Success Probability (%)
                              Risk Category
                              Treatment Recommendation
```

## Database Schema

### users
- id, email, hashed_password, full_name, role, is_active, timestamps

### patients
- id, patient_id, name, DOB, gender, contact, medical_history, timestamps

### clinical_data
- id, patient_id (FK), probing_depth, attachment_level, bleeding, mobility, etc.

### biomarkers
- id, patient_id (FK), IL-1β, TNF-α, MMP-8, RANKL, OPG, CRP, etc.

### predictions
- id, patient_id (FK), success_probability, risk_category, recommendation, etc.
