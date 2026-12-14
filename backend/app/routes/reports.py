import csv, io, os
from flask import Blueprint, request, jsonify, send_file, current_app
from openpyxl import Workbook
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet
from ..models import db, Student, Attendance, Marks, Prediction, Recommendation
from ..utils.helpers import current_user, roles_required, student_stats, can_access_student

bp = Blueprint("reports", __name__, url_prefix="/api/reports")
TITLE = "Student Performance and Dropout Prediction System Using Machine Learning"


def _student_rows():
    u = current_user()
    students = Student.query.filter_by(id=u.student_id).all() if u.role == "student" else Student.query.all()
    if request.args.get("department"):
        students = [s for s in students if s.department == request.args["department"]]
    if request.args.get("semester"):
        students = [s for s in students if str(s.semester) == request.args["semester"]]
    latest = {}
    for p in Prediction.query.filter_by(prediction_type="dropout").order_by(Prediction.created_at).all():
        latest[p.student_id] = p
    rows = []
    for s in students:
        p = latest.get(s.id)
        rows.append({**s.to_dict(student_stats(s.id)),
                     "risk_category": p.risk_category if p else "Not predicted",
                     "risk_probability": p.risk_probability if p else None,
                     "predicted_score": p.predicted_score if p else None})
    if request.args.get("risk"):
        rows = [r for r in rows if r["risk_category"] == request.args["risk"]]
    return rows


def _csv(rows, fields, filename):
    buf = io.StringIO(); w = csv.DictWriter(buf, fieldnames=fields, extrasaction="ignore")
    w.writeheader(); w.writerows(rows)
    return send_file(io.BytesIO(buf.getvalue().encode()), mimetype="text/csv",
                     as_attachment=True, download_name=filename)


def _excel(rows, fields, filename, sheet="Report"):
    wb = Workbook(); ws = wb.active; ws.title = sheet
    ws.append([TITLE]); ws.append(fields)
    for r in rows: ws.append([r.get(f) for f in fields])
    for col in ws.columns:
        ws.column_dimensions[col[0].column_letter].width = 18
    buf = io.BytesIO(); wb.save(buf); buf.seek(0)
    return send_file(buf, as_attachment=True, download_name=filename,
                     mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


def _pdf(title, intro_lines, table_data, filename):
    os.makedirs(current_app.config["REPORT_FOLDER"], exist_ok=True)
    path = os.path.join(current_app.config["REPORT_FOLDER"], filename)
    styles = getSampleStyleSheet()
    story = [Paragraph(TITLE, styles["Title"]), Paragraph(title, styles["Heading2"]), Spacer(1, 4 * mm)]
    for line in intro_lines:
        story.append(Paragraph(str(line), styles["Normal"])); story.append(Spacer(1, 2 * mm))
    if table_data:
        t = Table(table_data, repeatRows=1, hAlign="LEFT")
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 8), ("VALIGN", (0, 0), (-1, -1), "MIDDLE")]))
        story.append(t)
    story += [Spacer(1, 6 * mm), Paragraph(
        "Disclaimer: Predictions are early-warning estimates for teacher review and student "
        "support. They are not confirmed dropout decisions.", styles["Italic"])]
    SimpleDocTemplate(path, pagesize=A4, topMargin=15 * mm, bottomMargin=15 * mm).build(story)
    return send_file(path, as_attachment=True, download_name=filename, mimetype="application/pdf")


FIELDS = ["id", "usn", "full_name", "department", "semester", "attendance_percentage",
          "average_score", "failed_subjects", "risk_category", "risk_probability", "predicted_score"]


def _respond(rows, name):
    fmt = request.args.get("format", "json")
    if fmt == "csv": return _csv(rows, FIELDS, f"{name}.csv")
    if fmt == "excel": return _excel(rows, FIELDS, f"{name}.xlsx")
    if fmt == "pdf":
        table = [FIELDS] + [[str(r.get(f, "")) for f in FIELDS] for r in rows]
        return _pdf(name.replace("_", " ").title(), [f"Total records: {len(rows)}"], table, f"{name}.pdf")
    return jsonify(data=rows, total=len(rows))


@bp.get("/student/<int:sid>")
@roles_required("admin", "teacher", "student")
def student_report(sid):
    if not can_access_student(current_user(), sid):
        return jsonify(error="Forbidden"), 403
    s = db.get_or_404(Student, sid); stats = student_stats(sid)
    marks = Marks.query.filter_by(student_id=sid).all()
    att = Attendance.query.filter_by(student_id=sid).all()
    preds = Prediction.query.filter_by(student_id=sid).order_by(Prediction.created_at.desc()).all()
    recs = Recommendation.query.filter_by(student_id=sid).order_by(Recommendation.created_at.desc()).limit(10).all()
    fmt = request.args.get("format", "json")
    if fmt == "pdf":
        intro = [f"Student: {s.full_name} ({s.usn})", f"Department: {s.department} | Semester: {s.semester}",
                 f"Attendance: {stats['attendance_percentage']}% | Average score: {stats['average_score']} | "
                 f"Failed subjects: {stats['failed_subjects']}",
                 "Latest prediction: " + (f"{preds[0].risk_category} risk ({preds[0].risk_probability}%), "
                 f"predicted score {preds[0].predicted_score}" if preds else "Not predicted yet"),
                 "Recommendations: " + ("; ".join(r.text for r in recs[:5]) or "None yet")]
        table = [["Subject", "Internal 1", "Internal 2", "Assignment", "Practical", "Final Score"]] + \
                [[m.subject, m.internal1, m.internal2, m.assignment, m.practical, m.final_score] for m in marks]
        return _pdf("Individual Student Report", intro, table, f"student_{s.usn}_report.pdf")
    rows = [{**s.to_dict(stats), "risk_category": preds[0].risk_category if preds else "Not predicted",
             "risk_probability": preds[0].risk_probability if preds else None,
             "predicted_score": preds[0].predicted_score if preds else None}]
    if fmt in ("csv", "excel"): return _respond(rows, f"student_{s.usn}_report")
    return jsonify(student=s.to_dict(stats), marks=[m.to_dict() for m in marks],
                   attendance=[a.to_dict() for a in att],
                   predictions=[p.to_dict() for p in preds],
                   recommendations=[r.to_dict() for r in recs])


@bp.get("/dropout")
@roles_required("admin", "teacher", "student")
def dropout_report(): return _respond(_student_rows(), "dropout_risk_report")


@bp.get("/performance")
@roles_required("admin", "teacher", "student")
def performance_report(): return _respond(_student_rows(), "performance_report")


@bp.get("/attendance")
@roles_required("admin", "teacher", "student")
def attendance_report(): return _respond(_student_rows(), "attendance_report")


@bp.get("/department")
@roles_required("admin", "teacher")
def department_report(): return _respond(_student_rows(), "department_report")


@bp.get("/semester")
@roles_required("admin", "teacher")
def semester_report(): return _respond(_student_rows(), "semester_report")
