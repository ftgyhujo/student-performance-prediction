import os, json
import pandas as pd
from flask import Blueprint, request, jsonify, current_app, send_file
from werkzeug.utils import secure_filename
from ..models import db, Student, Prediction, Recommendation, ModelMetric, Attendance, Marks
from ..utils.helpers import current_user, roles_required, log_activity, can_access_student
from ..ml.predict import predict_dropout, predict_performance
from ..ml.train import train_all, generate_synthetic, validate_dataset, FEATURES
from ..services.recommendations import contributing_factors, build_recommendations

bp = Blueprint("prediction", __name__, url_prefix="/api/prediction")
ml_bp = Blueprint("ml", __name__, url_prefix="/api/ml")
DISCLAIMER = ("Prediction is an early-warning estimate only and requires teacher review. "
              "It is not a confirmed dropout decision.")


def features_from_student(student_id, overrides=None):
    att = Attendance.query.filter_by(student_id=student_id).all()
    marks = Marks.query.filter_by(student_id=student_id).all()
    f = {
        "attendance_percentage": round(sum(a.percentage for a in att) / len(att), 2) if att else 0,
        "internal_marks": round(sum((m.internal1 + m.internal2) for m in marks) / len(marks), 2) if marks else 0,
        "assignment_marks": round(sum(m.assignment / 20 * 100 for m in marks) / len(marks), 2) if marks else 0,
        "previous_semester_score": round(sum(m.previous_semester for m in marks) / len(marks), 2) if marks else 0,
        "failed_subjects": sum(1 for m in marks if m.final_score < 40),
        "assignment_completion": round(sum(m.assignment_completion for m in marks) / len(marks), 2) if marks else 0,
    }
    f["academic_trend"] = round(f["internal_marks"] - f["previous_semester_score"], 2)
    for k, v in (overrides or {}).items():
        if k in FEATURES and v not in ("", None):
            f[k] = float(v)
    return f


def _validate_features(f):
    for k in FEATURES:
        if k not in f: return f"Missing feature: {k}"
        v = float(f[k])
        if k == "failed_subjects":
            if v < 0 or v > 15: return "failed_subjects must be 0-15"
        elif k == "academic_trend":
            if v < -100 or v > 100: return "academic_trend must be -100 to 100"
        elif v < 0 or v > 100:
            return f"{k} must be 0-100"
    return None


def _resolve(request_data):
    """Return (student, features, error_response)."""
    u = current_user()
    sid = request_data.get("student_id")
    if u.role == "student":
        sid = u.student_id
    student = db.session.get(Student, sid) if sid else None
    if sid and not student:
        return None, None, (jsonify(error="Student not found"), 404)
    if student and not can_access_student(u, student.id):
        return None, None, (jsonify(error="Forbidden"), 403)
    if student:
        has_marks = Marks.query.filter_by(student_id=student.id).first() is not None
        manual = all(request_data.get(k) not in (None, "") for k in
                     ("internal_marks", "assignment_marks", "previous_semester_score"))
        if not has_marks and not manual:
            return None, None, (jsonify(error="No marks recorded for this student yet. "
                "Add academic marks first — prediction without marks would be misleading."), 422)
        f = features_from_student(student.id, request_data)
    else:
        f = {k: request_data.get(k) for k in FEATURES}
        if f.get("academic_trend") in (None, "") and f.get("internal_marks") is not None \
                and f.get("previous_semester_score") is not None:
            f["academic_trend"] = float(f["internal_marks"]) - float(f["previous_semester_score"])
    err = _validate_features(f)
    if err:
        return None, None, (jsonify(error=err), 400)
    return student, {k: float(f[k]) for k in FEATURES}, None


@bp.post("/dropout")
@roles_required("admin", "teacher", "student")
def dropout():
    student, f, err = _resolve(request.get_json(silent=True) or {})
    if err: return err
    result = predict_dropout(current_app.config["ML_DIR"], f)
    factors = contributing_factors(f)
    recs = build_recommendations(result["risk_category"], f)
    perf = predict_performance(current_app.config["ML_DIR"], f)
    saved = None
    if student:
        p = Prediction(student_id=student.id, prediction_type="dropout",
                       risk_category=result["risk_category"],
                       risk_probability=result["risk_probability"],
                       predicted_score=perf["predicted_score"],
                       performance_category=perf["performance_category"],
                       input_features=f, contributing_factors=factors,
                       model_name=result["model_name"], created_by=current_user().id)
        db.session.add(p); db.session.flush()
        for text, prio in recs:
            db.session.add(Recommendation(student_id=student.id, prediction_id=p.id,
                           risk_category=result["risk_category"], text=text, priority=prio))
        log_activity(current_user().id, "Dropout prediction",
                     f"{student.full_name}: {result['risk_category']} risk")
        db.session.commit(); saved = p.to_dict()
    return jsonify(student=student.to_dict() if student else None,
                   **result, predicted_score=perf["predicted_score"],
                   performance_category=perf["performance_category"],
                   contributing_factors=factors,
                   recommendations=[{"text": t, "priority": p} for t, p in recs],
                   prediction=saved, disclaimer=DISCLAIMER)


@bp.post("/performance")
@roles_required("admin", "teacher", "student")
def performance():
    student, f, err = _resolve(request.get_json(silent=True) or {})
    if err: return err
    result = predict_performance(current_app.config["ML_DIR"], f)
    risk = "Low" if result["predicted_score"] >= 65 else "Medium" if result["predicted_score"] >= 45 else "High"
    recs = build_recommendations(risk, f)
    if student:
        p = Prediction(student_id=student.id, prediction_type="performance",
                       risk_category=risk, predicted_score=result["predicted_score"],
                       performance_category=result["performance_category"],
                       input_features=f, contributing_factors=contributing_factors(f),
                       model_name=result["model_name"], created_by=current_user().id)
        db.session.add(p); db.session.commit()
    return jsonify(student=student.to_dict() if student else None, **result,
                   recommendations=[{"text": t, "priority": p} for t, p in recs],
                   disclaimer=DISCLAIMER)


@bp.get("/history")
@roles_required("admin", "teacher", "student")
def history():
    u = current_user(); q = Prediction.query
    if u.role == "student": q = q.filter_by(student_id=u.student_id)
    elif request.args.get("student_id"): q = q.filter_by(student_id=request.args["student_id"])
    if request.args.get("risk"): q = q.filter_by(risk_category=request.args["risk"])
    rows = q.order_by(Prediction.created_at.desc()).limit(300).all()
    return jsonify(data=[p.to_dict() for p in rows], total=len(rows))


@bp.get("/recommendations")
@roles_required("admin", "teacher", "student")
def recommendations():
    u = current_user(); q = Recommendation.query
    if u.role == "student": q = q.filter_by(student_id=u.student_id)
    elif request.args.get("student_id"): q = q.filter_by(student_id=request.args["student_id"])
    if request.args.get("risk"): q = q.filter_by(risk_category=request.args["risk"])
    rows = q.order_by(Recommendation.created_at.desc()).limit(300).all()
    return jsonify(data=[r.to_dict() for r in rows], total=len(rows))


@bp.put("/recommendations/<int:rid>")
@roles_required("admin", "teacher", "student")
def toggle_recommendation(rid):
    r = db.get_or_404(Recommendation, rid)
    if not can_access_student(current_user(), r.student_id):
        return jsonify(error="Forbidden"), 403
    r.is_done = bool((request.get_json(silent=True) or {}).get("is_done", not r.is_done))
    db.session.commit(); return jsonify(r.to_dict())


def _save_metrics(result):
    for m in result["metrics"]:
        db.session.add(ModelMetric(
            model_name=m["model_name"], model_type=m["model_type"],
            accuracy=m.get("accuracy"), precision=m.get("precision"), recall=m.get("recall"),
            f1_score=m.get("f1_score"), mae=m.get("mae"), rmse=m.get("rmse"), r2=m.get("r2"),
            confusion_matrix=m.get("confusion_matrix"), dataset_rows=m["dataset_rows"],
            is_synthetic=m["is_synthetic"]))
    db.session.commit()


@ml_bp.get("/metrics")
@roles_required("admin", "teacher", "student")
def metrics():
    path = os.path.join(current_app.config["ML_DIR"], "metrics.json")
    if not os.path.exists(path):
        result = train_all(generate_synthetic(), current_app.config["ML_DIR"], is_synthetic=True)
        _save_metrics(result)
    with open(path) as fh:
        return jsonify(json.load(fh))


@ml_bp.post("/train")
@roles_required("admin")
def train():
    """Train from uploaded CSV (multipart 'file') or regenerate synthetic demo data."""
    file = request.files.get("file")
    try:
        if file and file.filename:
            if not file.filename.lower().endswith(".csv"):
                return jsonify(error="Only .csv files are allowed"), 400
            path = os.path.join(current_app.config["UPLOAD_FOLDER"], secure_filename(file.filename))
            os.makedirs(current_app.config["UPLOAD_FOLDER"], exist_ok=True)
            file.save(path)
            df = pd.read_csv(path)
            missing = validate_dataset(df)
            if missing:
                return jsonify(error=f"Missing required columns: {', '.join(missing)}",
                               columns=list(df.columns)), 400
            result = train_all(df, current_app.config["ML_DIR"], is_synthetic=False)
        else:
            df = generate_synthetic()
            os.makedirs(current_app.config["DATASET_DIR"], exist_ok=True)
            df.to_csv(os.path.join(current_app.config["DATASET_DIR"], "sample_students.csv"), index=False)
            result = train_all(df, current_app.config["ML_DIR"], is_synthetic=True)
    except Exception as e:
        return jsonify(error=f"Training failed: {e}"), 400
    _save_metrics(result)
    log_activity(current_user().id, "Model training",
                 f"{result['rows']} rows, synthetic={result['is_synthetic']}")
    db.session.commit()
    return jsonify(result)


@ml_bp.post("/dataset/preview")
@roles_required("admin", "teacher")
def dataset_preview():
    file = request.files.get("file")
    if not file or not file.filename.lower().endswith(".csv"):
        return jsonify(error="Upload a .csv file"), 400
    try:
        df = pd.read_csv(file)
    except Exception as e:
        return jsonify(error=f"Invalid CSV: {e}"), 400
    return jsonify(rows=int(len(df)), columns=list(df.columns),
                   missing_columns=validate_dataset(df),
                   missing_values={c: int(df[c].isna().sum()) for c in df.columns},
                   preview=df.head(10).fillna("").to_dict(orient="records"))


@ml_bp.get("/dataset/template")
@roles_required("admin", "teacher", "student")
def dataset_template():
    path = os.path.join(current_app.config["DATASET_DIR"], "sample_students.csv")
    if not os.path.exists(path):
        os.makedirs(current_app.config["DATASET_DIR"], exist_ok=True)
        generate_synthetic(200).to_csv(path, index=False)
    return send_file(path, as_attachment=True, download_name="sample_students_template.csv")
