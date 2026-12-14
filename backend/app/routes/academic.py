from flask import Blueprint, request, jsonify
from ..models import db, Attendance, Marks, Subject, Student
from ..utils.helpers import current_user, roles_required, log_activity, can_access_student

att_bp = Blueprint("attendance", __name__, url_prefix="/api/attendance")
marks_bp = Blueprint("marks", __name__, url_prefix="/api/marks")
subjects_bp = Blueprint("subjects", __name__, url_prefix="/api/subjects")


def _scoped(model):
    u = current_user(); q = model.query
    if u.role == "student": q = q.filter_by(student_id=u.student_id)
    if request.args.get("student_id") and u.role != "student":
        q = q.filter_by(student_id=request.args["student_id"])
    if request.args.get("semester"): q = q.filter_by(semester=request.args["semester"])
    if request.args.get("subject"): q = q.filter(model.subject.ilike(f"%{request.args['subject']}%"))
    return q


@att_bp.get("")
@roles_required("admin", "teacher", "student")
def list_attendance():
    rows = _scoped(Attendance).order_by(Attendance.student_id).all()
    return jsonify(data=[a.to_dict() for a in rows], total=len(rows))


def _save_attendance(a, d):
    total, present = int(d.get("total_classes", a.total_classes or 0)), int(d.get("present_classes", a.present_classes or 0))
    if total <= 0 or present < 0 or present > total:
        return "Present classes must be between 0 and total classes (total > 0)"
    a.student_id = int(d.get("student_id", a.student_id or 0))
    a.subject = (d.get("subject") or a.subject or "").strip()
    a.semester = int(d.get("semester", a.semester or 1))
    a.total_classes, a.present_classes = total, present
    return None


@att_bp.post("")
@roles_required("admin", "teacher")
def create_attendance():
    d = request.get_json(silent=True) or {}
    if not db.session.get(Student, d.get("student_id") or 0):
        return jsonify(error="Valid student_id required"), 400
    a = Attendance(); err = _save_attendance(a, d)
    if err: return jsonify(error=err), 400
    db.session.add(a); db.session.commit()
    return jsonify(a.to_dict()), 201


@att_bp.put("/<int:aid>")
@roles_required("admin", "teacher")
def update_attendance(aid):
    a = db.get_or_404(Attendance, aid)
    err = _save_attendance(a, request.get_json(silent=True) or {})
    if err: return jsonify(error=err), 400
    db.session.commit(); return jsonify(a.to_dict())


@att_bp.delete("/<int:aid>")
@roles_required("admin", "teacher")
def delete_attendance(aid):
    db.session.delete(db.get_or_404(Attendance, aid)); db.session.commit()
    return jsonify(message="Attendance record deleted")


@marks_bp.get("")
@roles_required("admin", "teacher", "student")
def list_marks():
    rows = _scoped(Marks).order_by(Marks.student_id).all()
    return jsonify(data=[m.to_dict() for m in rows], total=len(rows))


def _save_marks(m, d):
    m.student_id = int(d.get("student_id", m.student_id or 0))
    m.subject = (d.get("subject") or m.subject or "").strip()
    m.semester = int(d.get("semester", m.semester or 1))
    limits = {"internal1": 50, "internal2": 50, "assignment": 20, "practical": 50,
              "previous_semester": 100, "assignment_completion": 100}
    for f, mx in limits.items():
        if f in d and d[f] not in ("", None):
            v = float(d[f])
            if v < 0 or v > mx: return f"{f} must be between 0 and {mx}"
            setattr(m, f, v)
    if not m.subject: return "Subject is required"
    return None


@marks_bp.post("")
@roles_required("admin", "teacher")
def create_marks():
    d = request.get_json(silent=True) or {}
    if not db.session.get(Student, d.get("student_id") or 0):
        return jsonify(error="Valid student_id required"), 400
    m = Marks(); err = _save_marks(m, d)
    if err: return jsonify(error=err), 400
    db.session.add(m); db.session.commit()
    return jsonify(m.to_dict()), 201


@marks_bp.put("/<int:mid>")
@roles_required("admin", "teacher")
def update_marks(mid):
    m = db.get_or_404(Marks, mid)
    err = _save_marks(m, request.get_json(silent=True) or {})
    if err: return jsonify(error=err), 400
    db.session.commit(); return jsonify(m.to_dict())


@marks_bp.delete("/<int:mid>")
@roles_required("admin", "teacher")
def delete_marks(mid):
    db.session.delete(db.get_or_404(Marks, mid)); db.session.commit()
    return jsonify(message="Marks record deleted")


@subjects_bp.get("")
@roles_required("admin", "teacher", "student")
def list_subjects():
    return jsonify(data=[s.to_dict() for s in Subject.query.order_by(Subject.semester, Subject.name).all()])


@subjects_bp.post("")
@roles_required("admin", "teacher")
def create_subject():
    d = request.get_json(silent=True) or {}
    if not d.get("code") or not d.get("name"):
        return jsonify(error="Code and name required"), 400
    if Subject.query.filter_by(code=d["code"]).first():
        return jsonify(error="Subject code already exists"), 409
    s = Subject(code=d["code"], name=d["name"], department=d.get("department"),
                semester=d.get("semester"), credits=d.get("credits", 4))
    db.session.add(s); db.session.commit()
    return jsonify(s.to_dict()), 201
