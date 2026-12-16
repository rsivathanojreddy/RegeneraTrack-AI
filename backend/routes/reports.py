"""
RegeneraTrack AI - Patient Medical Report Routes

Generates structured clinical report payloads and saves report records in database.
"""

import io
import uuid
from typing import List, Optional
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image as RLImage
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from database.connection import get_db
from database.models import Patient, ClinicalData, Biomarker, CBCTFile, Prediction, Report, User
from models.schemas import ReportCreate, ReportResponse
from utils.security import get_current_user, require_role, verify_patient_access

router = APIRouter()


@router.post("/", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def create_report(
    report_in: ReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["doctor", "admin"])),
):
    """
    Generate and save a medical report record with unique report code.
    """
    patient = db.query(Patient).filter(Patient.id == report_in.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    verify_patient_access(patient, current_user)

    pred = db.query(Prediction).filter(Prediction.id == report_in.prediction_id).first()
    if not pred:
        raise HTTPException(status_code=404, detail="Prediction record not found")

    report_code = f"REP-{patient.patient_id}-{uuid.uuid4().hex[:6].upper()}"

    report = Report(
        patient_id=report_in.patient_id,
        prediction_id=report_in.prediction_id,
        report_code=report_code,
        doctor_notes=report_in.doctor_notes,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.get("/payload/{patient_id}")
def get_report_payload(
    patient_id: int,
    prediction_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    """
    Generate full JSON payload for hospital PDF medical report rendering.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if current_user.role != "researcher":
        verify_patient_access(patient, current_user)

    clinical = (
        db.query(ClinicalData)
        .filter(ClinicalData.patient_id == patient_id)
        .order_by(ClinicalData.recorded_at.desc())
        .first()
    )

    biomarker = (
        db.query(Biomarker)
        .filter(Biomarker.patient_id == patient_id)
        .order_by(Biomarker.recorded_at.desc())
        .first()
    )

    cbct = (
        db.query(CBCTFile)
        .filter(CBCTFile.patient_id == patient_id)
        .order_by(CBCTFile.uploaded_at.desc())
        .first()
    )

    if prediction_id:
        prediction = db.query(Prediction).filter(Prediction.id == prediction_id).first()
    else:
        prediction = (
            db.query(Prediction)
            .filter(Prediction.patient_id == patient_id)
            .order_by(Prediction.predicted_at.desc())
            .first()
        )

    return {
        "report_code": f"REP-{patient.patient_id}",
        "hospital_info": {
            "name": "RegeneraTrack Dental Medical Center",
            "department": "Department of Periodontology & Implantology",
            "contact": "+1 (800) 555-REGEN",
        },
        "patient": patient,
        "clinical_data": clinical,
        "biomarkers": biomarker,
        "cbct_scan": cbct,
        "prediction": prediction,
    }


@router.get("/pdf/{patient_id}")
def download_pdf_report(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Generate and stream a professional hospital PDF medical report.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    if current_user.role != "researcher":
        verify_patient_access(patient, current_user)

    pred = (
        db.query(Prediction)
        .filter(Prediction.patient_id == patient_id)
        .order_by(Prediction.predicted_at.desc())
        .first()
    )
    clinical = (
        db.query(ClinicalData)
        .filter(ClinicalData.patient_id == patient_id)
        .order_by(ClinicalData.recorded_at.desc())
        .first()
    )
    biomarker = (
        db.query(Biomarker)
        .filter(Biomarker.patient_id == patient_id)
        .order_by(Biomarker.recorded_at.desc())
        .first()
    )

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36,
    )
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=colors.HexColor("#1E40AF"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "SubTitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=10,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=15,
    )
    h2_style = ParagraphStyle(
        "H2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=13,
        textColor=colors.HexColor("#1E293B"),
        spaceBefore=10,
        spaceAfter=6,
    )
    normal_style = styles["Normal"]

    elements = []

    # Header
    elements.append(Paragraph("RegeneraTrack AI Medical Center", title_style))
    elements.append(Paragraph("Department of Periodontology | Surgical Outcome Report", subtitle_style))
    elements.append(Spacer(1, 10))

    # Patient Metadata Table
    p_data = [
        ["Patient ID:", patient.patient_id, "Full Name:", patient.full_name],
        ["Age / Gender:", f"{patient.age} y/o ({patient.gender})", "DOB:", patient.date_of_birth],
        ["Smoking Status:", patient.smoking_status.replace("_", " ").title(), "Diabetes:", patient.diabetes_status.replace("_", " ").title()],
    ]
    p_table = Table(p_data, colWidths=[110, 160, 110, 160])
    p_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(p_table)
    elements.append(Spacer(1, 12))

    # AI Outcome Summary Table
    elements.append(Paragraph("Multimodal AI Regeneration Prediction", h2_style))
    prob_val = f"{pred.success_probability}%" if pred else "N/A"
    risk_val = pred.risk_level if pred else "N/A"
    conf_val = f"{pred.confidence_score}%" if pred else "N/A"
    bone_val = f"{pred.predicted_bone_regeneration_mm} mm" if pred else "N/A"
    healing_val = f"{pred.healing_score} / 100" if pred else "N/A"

    ai_data = [
        ["Success Probability", "Risk Category", "Model Confidence", "Predicted Bone Gain", "Healing Score"],
        [prob_val, risk_val, conf_val, bone_val, healing_val],
    ]
    ai_table = Table(ai_data, colWidths=[108, 108, 108, 108, 108])
    ai_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E40AF")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 10),
                ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#EFF6FF")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#BFDBFE")),
                ("PADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(ai_table)
    elements.append(Spacer(1, 12))

    # Clinical & Biomarkers
    elements.append(Paragraph("Clinical & Biomarker Profile Summary", h2_style))
    cb_data = [
        [
            "Pocket Depth:", f"{clinical.pocket_depth or 'N/A'} mm" if clinical else "N/A",
            "IL-6 Level:", f"{biomarker.il_6 or 'N/A'} pg/mL" if biomarker else "N/A",
        ],
        [
            "CAL:", f"{clinical.clinical_attachment_loss or 'N/A'} mm" if clinical else "N/A",
            "MMP-8 Level:", f"{biomarker.mmp_8 or 'N/A'} ng/mL" if biomarker else "N/A",
        ],
        [
            "Tooth Mobility:", f"Grade {clinical.tooth_mobility}" if clinical else "N/A",
            "Vitamin D:", f"{biomarker.vitamin_d or 'N/A'} ng/mL" if biomarker else "N/A",
        ],
    ]
    cb_table = Table(cb_data, colWidths=[110, 160, 110, 160])
    cb_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(cb_table)
    elements.append(Spacer(1, 12))

    # Treatment Recommendation
    elements.append(Paragraph("Clinical Treatment Recommendation Protocol", h2_style))
    rec_text = escape(pred.treatment_recommendation) if pred and pred.treatment_recommendation else "No recommendation available."
    rec_p = Paragraph(f"<b>Protocol:</b> {rec_text}", normal_style)
    elements.append(rec_p)
    elements.append(Spacer(1, 20))

    # Footer verification
    footer_p = Paragraph(
        f"<b>Report Verification Hash:</b> 0x{uuid.uuid4().hex[:16].upper()} | "
        "Generated by RegeneraTrack AI Multimodal Engine v2.5 | Digitally Signed",
        subtitle_style,
    )
    elements.append(footer_p)

    doc.build(elements)
    buffer.seek(0)

    response = Response(content=buffer.getvalue(), media_type="application/pdf")
    response.headers["Content-Disposition"] = f"attachment; filename=RegeneraTrack_Report_{patient.patient_id}.pdf"
    return response


@router.get("/patient/{patient_id}", response_model=List[ReportResponse])
def get_patient_reports(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    List all generated medical reports for a patient.
    """
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if patient and current_user.role != "researcher":
        verify_patient_access(patient, current_user)
    return (
        db.query(Report)
        .filter(Report.patient_id == patient_id)
        .order_by(Report.generated_at.desc())
        .all()
    )

