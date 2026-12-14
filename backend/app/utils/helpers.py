from functools import wraps
from flask import jsonify, request
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from ..models import db, User, ActivityLog, Attendance, Marks


def current_user():
    uid = get_jwt_identity()
    return db.session.get(User, int(uid)) if uid else None


def roles_required(*roles):
    def deco(fn):
        @wraps(fn)
        def wrapper(*a, **kw):
            verify_jwt_in_request()
            u = current_user()
            if not u or not u.is_active:
                return jsonify(error="Account inactive or not found"), 401
            if roles and u.role not in roles:
                return jsonify(error="Forbidden: insufficient role"), 403
            return fn(*a, **kw)
        return wrapper
    return deco


def log_activity(user_id, action, details=""):
    db.session.add(ActivityLog(user_id=user_id, action=action, details=details))


def student_stats(student_id):
    att = Attendance.query.filter_by(student_id=student_id).all()
    marks = Marks.query.filter_by(student_id=student_id).all()
    att_pct = round(sum(a.percentage for a in att) / len(att), 2) if att else 0
    avg = round(sum(m.final_score for m in marks) / len(marks), 2) if marks else 0
    failed = sum(1 for m in marks if m.final_score < 40)
    return {"attendance_percentage": att_pct, "average_score": avg,
            "failed_subjects": failed, "subjects_count": len(marks)}


def can_access_student(user, student_id):
    if user.role in ("admin", "teacher"):
        return True
    return user.student_id == student_id


def paginate(query, serializer):
    page = request.args.get("page", 1, type=int)
    per = min(request.args.get("per_page", 100, type=int), 500)
    total = query.count()
    items = query.offset((page - 1) * per).limit(per).all()
    return {"data": [serializer(x) for x in items], "total": total, "page": page, "per_page": per}
