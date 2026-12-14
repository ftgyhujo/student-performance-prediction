from collections import defaultdict
from flask import Blueprint, jsonify, request
from ..models import db, Student, Attendance, Marks, Prediction, ActivityLog
from ..utils.helpers import current_user, roles_required, student_stats

bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


def _latest_risk():
    latest = {}
    for p in Prediction.query.filter_by(prediction_type="dropout").order_by(Prediction.created_at).all():
        latest[p.student_id] = p
    return latest


@bp.get("/dashboard")
@roles_required("admin", "teacher", "student")
def dashboard():
    u = current_user()
    students = Student.query.filter_by(id=u.student_id).all() if u.role == "student" else Student.query.all()
    ids = {s.id for s in students}
    att = [a for a in Attendance.query.all() if a.student_id in ids]
    marks = [m for m in Marks.query.all() if m.student_id in ids]
    latest = {k: v for k, v in _latest_risk().items() if k in ids}
    risk_counts = {"Low": 0, "Medium": 0, "High": 0}
    for p in latest.values():
        if p.risk_category in risk_counts: risk_counts[p.risk_category] += 1

    dept = defaultdict(list); sem = defaultdict(list); subj = defaultdict(list)
    for s in students:
        st = student_stats(s.id)
        dept[s.department].append(st); sem[s.semester].append(st)
    for m in marks: subj[m.subject].append(m.final_score)

    def agg(groups, key_name):
        return [{key_name: k, "students": len(v),
                 "avg_score": round(sum(x["average_score"] for x in v) / len(v), 2),
                 "avg_attendance": round(sum(x["attendance_percentage"] for x in v) / len(v), 2)}
                for k, v in sorted(groups.items(), key=lambda x: str(x[0]))]

    attention = []
    for sid, p in latest.items():
        if p.risk_category in ("High", "Medium"):
            s = db.session.get(Student, sid)
            if s: attention.append({**s.to_dict(student_stats(sid)),
                                    "risk_category": p.risk_category,
                                    "risk_probability": p.risk_probability})
    attention.sort(key=lambda x: (x["risk_category"] != "High", -(x["risk_probability"] or 0)))

    return jsonify(
        stats={
            "total_students": len(students),
            "active_students": sum(1 for s in students if s.status == "active"),
            "at_risk": risk_counts["Medium"] + risk_counts["High"],
            "high_risk": risk_counts["High"],
            "avg_attendance": round(sum(a.percentage for a in att) / len(att), 2) if att else 0,
            "avg_score": round(sum(m.final_score for m in marks) / len(marks), 2) if marks else 0,
        },
        risk_distribution=[{"name": k, "value": v} for k, v in risk_counts.items()],
        department_performance=agg(dept, "department"),
        semester_performance=agg(sem, "semester"),
        subject_performance=[{"subject": k, "avg_score": round(sum(v) / len(v), 2), "records": len(v)}
                             for k, v in sorted(subj.items())],
        attendance_bands=[
            {"band": b, "students": sum(1 for s in students
             if lo <= student_stats(s.id)["attendance_percentage"] < hi)}
            for b, lo, hi in [("<65%", 0, 65), ("65-75%", 65, 75), ("75-85%", 75, 85), ("85-100%", 85, 101)]],
        recent_students=[s.to_dict(student_stats(s.id)) for s in
                         sorted(students, key=lambda x: x.created_at, reverse=True)[:6]],
        recent_predictions=[p.to_dict() for p in Prediction.query
                            .filter(Prediction.student_id.in_(ids) if ids else False)
                            .order_by(Prediction.created_at.desc()).limit(8).all()],
        attention=attention[:8],
        recent_activity=[a.to_dict() for a in ActivityLog.query.order_by(ActivityLog.created_at.desc()).limit(8).all()]
        if u.role != "student" else [],
    )


@bp.get("/performance")
@roles_required("admin", "teacher", "student")
def performance():
    return dashboard()


@bp.get("/attendance")
@roles_required("admin", "teacher", "student")
def attendance():
    u = current_user()
    q = Attendance.query
    if u.role == "student": q = q.filter_by(student_id=u.student_id)
    rows = q.all()
    by_subject = defaultdict(list)
    for a in rows: by_subject[a.subject].append(a.percentage)
    return jsonify(data=[a.to_dict() for a in rows],
                   subject_average=[{"subject": k, "avg_attendance": round(sum(v) / len(v), 2)}
                                    for k, v in sorted(by_subject.items())])


@bp.get("/dropout-risk")
@roles_required("admin", "teacher", "student")
def dropout_risk():
    u = current_user()
    latest = _latest_risk()
    if u.role == "student":
        latest = {k: v for k, v in latest.items() if k == u.student_id}
    rows = []
    for sid, p in latest.items():
        s = db.session.get(Student, sid)
        if s: rows.append({**s.to_dict(student_stats(sid)), "risk_category": p.risk_category,
                           "risk_probability": p.risk_probability, "predicted_score": p.predicted_score})
    return jsonify(data=sorted(rows, key=lambda x: -(x["risk_probability"] or 0)),
                   distribution=[{"name": k, "value": sum(1 for r in rows if r["risk_category"] == k)}
                                 for k in ("Low", "Medium", "High")])
