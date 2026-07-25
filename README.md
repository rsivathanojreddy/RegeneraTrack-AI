# RegeneraTrack AI

**Periodontal Regeneration Outcome Predictor**

An AI-powered web application that predicts periodontal regeneration success before surgery using CBCT images, clinical parameters, and biomarker data.

## What It Predicts

- **Success Probability (%)** — Likelihood of regeneration success
- **Risk Category** — Low / Medium / High risk classification
- **Treatment Recommendation** — Suggested treatment approach

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React, React Router, Axios, Tailwind CSS |
| Backend | Python, FastAPI |
| Database | SQLite (dev) / PostgreSQL (prod) |
| AI/ML | TensorFlow, Scikit-learn, OpenCV, NumPy, Pandas |
| Medical Imaging | pydicom, SimpleITK |
| Deployment | Vercel (frontend), Render (backend) |

## Project Structure

```
RegeneraTrack-AI/
├── frontend/          # React + Vite frontend
│   ├── src/
│   │   ├── components/  # Reusable UI components
│   │   ├── pages/       # Page-level components
│   │   └── ...
│   └── ...
├── backend/           # FastAPI backend
│   ├── routes/        # API route handlers
│   ├── database/      # SQLAlchemy models & connection
│   ├── models/        # Pydantic schemas
│   └── ...
├── dataset/           # Training data
├── models/            # Trained AI model files
├── reports/           # Generated patient reports
├── docs/              # Documentation
└── regenera.md        # Project specification
```

## Getting Started

### Prerequisites

- Node.js >= 18
- Python >= 3.10

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend will start at `http://localhost:5173`.

### Backend Setup

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload
```

The backend API will start at `http://localhost:8000`.

### Environment Variables

Copy the `.env.example` files and fill in your values:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

## License

This project is for educational and research purposes.
