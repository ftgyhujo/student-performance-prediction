from datetime import datetime
from flask import Blueprint, request, jsonify
from ..models import db, Student, Attendance, Marks, Prediction, Recommendation, SemesterResult
from ..utils.helpers import current_user, roles_required, log_activity, student_stats, can_access_student

bp = Blueprint("students", __name__, url_prefix="/api/students")
FIELDS = ["usn", "full_name", "email", "phone", "department", "semester",
          "academic_year", "gender", "status"]


def _parse_date(v):
    try: return datetime.strptime(v, "%Y-%m-%d").date() if v else None
    except ValueError: return None


def _apply(s, d):
    for f in FIELDS:
        if f in d and d[f] not in ("", None):
            setattr(s, f, int(d[f]) if f == "semester" else str(d[f]).strip())
    if "date_of_birth" in d: s.date_of_birth = _parse_date(d["date_of_birth"])
    if "admission_date" in d: s.admission_date = _parse_date(d["admission_date"])


@bp.get("")
@roles_required("admin", "teacher", "student")
def list_students():
    u = current_user()
    q = Student.query
    if u.role == "student":
        q = q.filter_by(id=u.student_id)
    if request.args.get("department"): q = q.filter_by(department=request.args["department"])
    if request.args.get("semester"): q = q.filter_by(semester=request.args["semester"])
    if request.args.get("status"): q = q.filter_by(status=request.args["status"])
    if request.args.get("search"):
        s = f"%{request.args['search']}%"
        q = q.filter(db.or_(Student.full_name.ilike(s), Student.usn.ilike(s), Student.email.ilike(s)))
    rows = q.order_by(Student.full_name).all()
    return jsonify(data=[s.to_dict(student_stats(s.id)) for s in rows], total=len(rows))


@bp.post("")
@roles_required("admin", "teacher")
def create_student():
    d = request.get_json(silent=True) or {}
    for f in ("usn", "full_name", "email", "department", "semester"):
        if not d.get(f): return jsonify(error=f"{f} is required"), 400
    if Student.query.filter_by(usn=d["usn"].strip()).first():
        return jsonify(error="USN already exists"), 409
    if Student.query.filter_by(email=d["email"].strip().lower()).first():
        return jsonify(error="Email already exists"), 409
    s = Student(usn=d["usn"].strip(), full_name=d["full_name"].strip(),
                email=d["email"].strip().lower(), department=d["department"],
                semester=int(d["semester"]))
    _apply(s, d)
    db.session.add(s); db.session.flush()
    log_activity(current_user().id, "Student added", f"{s.full_name} ({s.usn})")
    db.session.commit()
    return jsonify(s.to_dict(student_stats(s.id))), 201


@bp.get("/<int:sid>")
@roles_required("admin", "teacher", "student")
def get_student(sid):
    if not can_access_student(current_user(), sid):
        return jsonify(error="Forbidden"), 403
    s = db.get_or_404(Student, sid)
    return jsonify({**s.to_dict(student_stats(s.id)),
                    "attendance": [a.to_dict() for a in Attendance.query.filter_by(student_id=sid).all()],
                    "marks": [m.to_dict() for m in Marks.query.filter_by(student_id=sid).all()],
                    "semester_results": [r.to_dict() for r in SemesterResult.query.filter_by(student_id=sid).order_by(SemesterResult.semester).all()],
                    "predictions": [p.to_dict() for p in Prediction.query.filter_by(student_id=sid).order_by(Prediction.created_at.desc()).limit(20).all()],
                    "recommendations": [r.to_dict() for r in Recommendation.query.filter_by(student_id=sid).order_by(Recommendation.created_at.desc()).limit(20).all()]})


@bp.put("/<int:sid>")
@roles_required("admin", "teacher")
def update_student(sid):
    s = db.get_or_404(Student, sid); d = request.get_json(silent=True) or {}
    if d.get("usn") and d["usn"] != s.usn and Student.query.filter_by(usn=d["usn"]).first():
        return jsonify(error="USN already exists"), 409
    _apply(s, d)
    log_activity(current_user().id, "Student updated", f"{s.full_name} ({s.usn})")
    db.session.commit()
    return jsonify(s.to_dict(student_stats(s.id)))


@bp.delete("/<int:sid>")
@roles_required("admin")
def delete_student(sid):
    s = db.get_or_404(Student, sid)
    log_activity(current_user().id, "Student deleted", f"{s.full_name} ({s.usn})")
    db.session.delete(s); db.session.commit()
    return jsonify(message="Student deleted")
