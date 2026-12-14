import time
from collections import defaultdict
from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required
from ..models import db, User, Student
from ..utils.helpers import current_user, roles_required, log_activity

bp = Blueprint("auth", __name__, url_prefix="/api/auth")
_login_attempts = defaultdict(list)  # simple in-memory brute-force guard


def _rate_limited(key):
    now = time.time()
    _login_attempts[key] = [x for x in _login_attempts[key] if now - x < 900]
    return len(_login_attempts[key]) >= 10


@bp.post("/login")
def login():
    d = request.get_json(silent=True) or {}
    email = (d.get("email") or "").strip().lower()
    key = f"{request.remote_addr}:{email}"
    if _rate_limited(key):
        return jsonify(error="Too many failed login attempts. Try again in 15 minutes."), 429
    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(d.get("password") or ""):
        _login_attempts[key].append(time.time())
        return jsonify(error="Invalid email or password"), 401
    _login_attempts.pop(key, None)
    if not user.is_active:
        return jsonify(error="Account is deactivated"), 403
    log_activity(user.id, "Login", f"{user.role} signed in")
    db.session.commit()
    return jsonify(access_token=create_access_token(identity=str(user.id),
                   additional_claims={"role": user.role}), user=user.to_dict())


@bp.post("/register")
def register():
    d = request.get_json(silent=True) or {}
    name, email, pw = (d.get("name") or "").strip(), (d.get("email") or "").strip().lower(), d.get("password") or ""
    role = "student"  # public self-registration: students only; admin creates teacher/admin accounts
    if not name or "@" not in email or len(pw) < 8:
        return jsonify(error="Name, valid email and password (min 8 chars) required"), 400
    if User.query.filter_by(email=email).first():
        return jsonify(error="Email already registered"), 409
    usn = (d.get("usn") or "").strip()
    s = Student.query.filter_by(usn=usn).first() if usn else None
    if not s:
        return jsonify(error="USN not found. Ask admin to create your student record first."), 404
    if (s.email or "").lower() != email:
        return jsonify(error="Email does not match the campus email on record for this USN."), 403
    if User.query.filter_by(student_id=s.id).first():
        return jsonify(error="An account already exists for this USN. Sign in or ask admin."), 409
    student_id = s.id
    u = User(name=name, email=email, role=role, student_id=student_id)
    u.set_password(pw)
    db.session.add(u); db.session.flush()
    log_activity(u.id, "Register", f"New {role} account")
    db.session.commit()
    return jsonify(access_token=create_access_token(identity=str(u.id),
                   additional_claims={"role": u.role}), user=u.to_dict()), 201


@bp.post("/logout")
@jwt_required()
def logout():
    u = current_user()
    if u:
        log_activity(u.id, "Logout"); db.session.commit()
    return jsonify(message="Logged out. Discard the token on the client.")


@bp.get("/profile")
@jwt_required()
def profile():
    u = current_user()
    return jsonify(u.to_dict()) if u else (jsonify(error="Not found"), 404)


@bp.put("/profile")
@jwt_required()
def update_profile():
    u, d = current_user(), request.get_json(silent=True) or {}
    if d.get("name"): u.name = d["name"].strip()
    if d.get("new_password"):
        if not u.check_password(d.get("current_password") or ""):
            return jsonify(error="Current password is incorrect"), 400
        if len(d["new_password"]) < 8:
            return jsonify(error="New password must be at least 8 characters"), 400
        u.set_password(d["new_password"])
    db.session.commit()
    return jsonify(u.to_dict())


# ---- User management (admin) ----
users_bp = Blueprint("users", __name__, url_prefix="/api/users")


@users_bp.get("")
@roles_required("admin")
def list_users():
    q = User.query
    if request.args.get("role"): q = q.filter_by(role=request.args["role"])
    if request.args.get("search"):
        s = f"%{request.args['search']}%"
        q = q.filter(db.or_(User.name.ilike(s), User.email.ilike(s)))
    return jsonify(data=[u.to_dict() for u in q.order_by(User.id).all()])


@users_bp.post("")
@roles_required("admin")
def create_user():
    d = request.get_json(silent=True) or {}
    if User.query.filter_by(email=(d.get("email") or "").lower()).first():
        return jsonify(error="Email already exists"), 409
    if d.get("role") not in ("admin", "teacher", "student") or len(d.get("password") or "") < 8:
        return jsonify(error="Valid role and password (min 8) required"), 400
    u = User(name=d["name"], email=d["email"].strip().lower(), role=d["role"],
             student_id=d.get("student_id") or None)
    u.set_password(d["password"])
    db.session.add(u); db.session.commit()
    return jsonify(u.to_dict()), 201


@users_bp.put("/<int:uid>")
@roles_required("admin")
def update_user(uid):
    u = db.get_or_404(User, uid); d = request.get_json(silent=True) or {}
    for f in ("name", "role", "is_active", "student_id"):
        if f in d: setattr(u, f, d[f])
    if d.get("password"): u.set_password(d["password"])
    db.session.commit(); return jsonify(u.to_dict())


@users_bp.delete("/<int:uid>")
@roles_required("admin")
def delete_user(uid):
    u = db.get_or_404(User, uid)
    if u.id == current_user().id:
        return jsonify(error="You cannot delete your own account"), 400
    db.session.delete(u); db.session.commit()
    return jsonify(message="User deleted")
