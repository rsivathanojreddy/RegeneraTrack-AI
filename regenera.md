# RegeneraTrack AI – Project Architect

## Project Overview

Project Name:
RegeneraTrack AI – Periodontal Regeneration Outcome Predictor

Project Type:
AI-based Healthcare Web Application

Goal:
Develop an AI-powered web application that predicts periodontal regeneration success before surgery using:

- CBCT Images
- Clinical Parameters
- Biomarker Data

The system predicts:

- Success Probability (%)
- Risk Category
- Treatment Recommendation

---

# Architecture

Use a 3-Layer Architecture.

## Layer 1 – Directive

Always follow these objectives.

- Build the application module by module.
- Never skip implementation steps.
- Complete one module before starting another.
- Generate production-quality code.
- Keep all code modular.
- Use reusable components.

---

## Layer 2 – Orchestration

Always follow this order.

Planning

↓

Frontend

↓

Backend

↓

Database

↓

Authentication

↓

AI Model

↓

API Integration

↓

Testing

↓

Deployment

Never change this order.

---

## Layer 3 – Execution

Implement only one task at a time.

Every generated code must:

- compile
- be error free
- include comments
- follow best practices
- avoid duplicate code

---

# Tech Stack

Frontend

React
React Router
Axios
Tailwind CSS

Backend

Python
FastAPI

Database

SQLite (development)

PostgreSQL (production)

AI

TensorFlow

Scikit-learn

OpenCV

NumPy

Pandas

Medical Imaging

pydicom

SimpleITK

Deployment

Vercel

Render

GitHub

---

# Folder Structure

RegeneraTrack/

frontend/

backend/

dataset/

models/

reports/

docs/

README.md

---

# Development Rules

Always:

Create reusable React components.

Separate UI and Business Logic.

Store APIs inside

backend/routes/

Store models inside

backend/models/

Store database code inside

backend/database/

Never write everything inside App.jsx.

---

# Frontend Pages

Login

Dashboard

Patient Registration

Upload CBCT

Clinical Data

Biomarkers

Prediction

Result

History

Settings

---

# Backend Modules

Authentication

Patient Management

CBCT Upload

Biomarker Processing

Prediction API

Report Generator

Database API

---

# Database Tables

patients

clinical_data

biomarkers

predictions

users

---

# AI Workflow

CBCT Image

↓

Preprocessing

↓

CNN Feature Extraction

↓

Clinical Features

↓

Biomarker Features

↓

Fusion Layer

↓

Prediction

↓

Probability Score

↓

Treatment Recommendation

---

# UI Design

Modern Medical Dashboard

Blue Theme

Responsive

Sidebar Navigation

Cards

Charts

Progress Bars

Dark Mode Ready

---

# Coding Rules

Never use inline CSS.

Always use reusable components.

Always validate user input.

Use async APIs.

Use environment variables.

Generate documentation.

Generate comments.

Follow PEP8 for Python.

Follow React Best Practices.

---

# Output Requirement

Whenever implementing a feature:

1. Explain the feature.

2. Create folder.

3. Create files.

4. Write code.

5. Explain code.

6. Test.

7. Continue only after success. 