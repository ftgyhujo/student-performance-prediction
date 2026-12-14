"""ML training: dropout-risk classification + performance regression.

If no real labelled dataset is supplied, a clearly-labelled SYNTHETIC dataset
is generated for development/testing. Synthetic metrics must never be
presented as real student outcomes.
Features use only information available BEFORE the outcome (no leakage):
attendance, internal marks, assignment marks/completion, previous-semester
score, failed subjects so far, and academic trend.
"""
import os, json
import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import (accuracy_score, precision_score, recall_score,
                             f1_score, confusion_matrix, mean_absolute_error,
                             mean_squared_error, r2_score)

FEATURES = ["attendance_percentage", "internal_marks", "assignment_marks",
            "previous_semester_score", "failed_subjects", "academic_trend",
            "assignment_completion"]
LABELS = ["Low", "Medium", "High"]


def generate_synthetic(n=1500, seed=42):
    rng = np.random.default_rng(seed)
    ability = rng.normal(0, 1, n)
    attendance = np.clip(78 + ability * 12 + rng.normal(0, 10, n), 25, 100)
    internal = np.clip(58 + ability * 16 + (attendance - 78) * 0.25 + rng.normal(0, 9, n), 5, 100)
    assign_marks = np.clip(62 + ability * 14 + rng.normal(0, 11, n), 0, 100)
    assign_comp = np.clip(assign_marks + rng.normal(0, 8, n), 0, 100)
    prev = np.clip(60 + ability * 15 + rng.normal(0, 8, n), 10, 100)
    failed = np.clip(np.round((55 - internal) / 18 + rng.normal(0, 0.7, n)), 0, 6).astype(int)
    trend = np.clip((internal - prev) * 0.6 + rng.normal(0, 4, n), -30, 30)
    # Latent risk score -> label (rule-based ground truth for synthetic data)
    risk = (0.30 * (100 - attendance) + 0.25 * (100 - internal) + 0.15 * (100 - assign_comp)
            + 0.15 * (100 - prev) + 6 * failed - 0.4 * trend + rng.normal(0, 4, n))
    label = np.where(risk < 28, "Low", np.where(risk < 45, "Medium", "High"))
    # Future score (regression target; not used as an input feature)
    score = np.clip(0.35 * internal + 0.25 * prev + 0.20 * attendance
                    + 0.20 * assign_marks - 2.5 * failed + rng.normal(0, 4, n), 0, 100)
    return pd.DataFrame({
        "attendance_percentage": attendance.round(2), "internal_marks": internal.round(2),
        "assignment_marks": assign_marks.round(2), "previous_semester_score": prev.round(2),
        "failed_subjects": failed, "academic_trend": trend.round(2),
        "assignment_completion": assign_comp.round(2),
        "dropout_risk": label, "final_score": score.round(2)})


def validate_dataset(df):
    missing = [c for c in FEATURES + ["dropout_risk"] if c not in df.columns]
    return missing


def preprocess(df):
    df = df.copy()
    for c in FEATURES:
        df[c] = pd.to_numeric(df[c], errors="coerce")
        df[c] = df[c].fillna(df[c].median())
    if "final_score" in df.columns:
        df["final_score"] = pd.to_numeric(df["final_score"], errors="coerce")
        df["final_score"] = df["final_score"].fillna(df["final_score"].median())
    else:
        df["final_score"] = (0.4 * df["internal_marks"] + 0.3 * df["previous_semester_score"]
                             + 0.3 * df["attendance_percentage"]).clip(0, 100)
    df["dropout_risk"] = df["dropout_risk"].astype(str).str.strip().str.capitalize()
    df = df[df["dropout_risk"].isin(LABELS)]
    return df


def train_all(df, ml_dir, is_synthetic=True):
    os.makedirs(ml_dir, exist_ok=True)
    df = preprocess(df)
    if len(df) < 60 or df["dropout_risk"].nunique() < 2:
        raise ValueError("Dataset too small or missing risk classes (need >=60 rows, >=2 classes)")
    X, y, y_reg = df[FEATURES], df["dropout_risk"], df["final_score"]
    X_tr, X_te, y_tr, y_te, yr_tr, yr_te = train_test_split(
        X, y, y_reg, test_size=0.2, random_state=42, stratify=y)

    candidates = {
        "Random Forest Classifier": RandomForestClassifier(n_estimators=200, max_depth=16, random_state=42, class_weight="balanced"),
        "Logistic Regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000, class_weight="balanced")),
        "Decision Tree Classifier": DecisionTreeClassifier(max_depth=8, random_state=42, class_weight="balanced"),
    }
    metrics, best_name, best_model, best_f1 = [], None, None, -1
    for name, model in candidates.items():
        model.fit(X_tr, y_tr)
        pred = model.predict(X_te)
        m = {"model_name": name, "model_type": "classification",
             "accuracy": round(float(accuracy_score(y_te, pred)), 4),
             "precision": round(float(precision_score(y_te, pred, average="weighted", zero_division=0)), 4),
             "recall": round(float(recall_score(y_te, pred, average="weighted", zero_division=0)), 4),
             "f1_score": round(float(f1_score(y_te, pred, average="weighted", zero_division=0)), 4),
             "confusion_matrix": confusion_matrix(y_te, pred, labels=LABELS).tolist(),
             "labels": LABELS, "dataset_rows": int(len(df)), "is_synthetic": bool(is_synthetic)}
        metrics.append(m)
        if m["f1_score"] > best_f1:
            best_f1, best_name, best_model = m["f1_score"], name, model

    reg = RandomForestRegressor(n_estimators=200, max_depth=14, random_state=42)
    reg.fit(X_tr, yr_tr)
    rp = reg.predict(X_te)
    metrics.append({"model_name": "Random Forest Regressor", "model_type": "regression",
                    "mae": round(float(mean_absolute_error(yr_te, rp)), 4),
                    "rmse": round(float(np.sqrt(mean_squared_error(yr_te, rp))), 4),
                    "r2": round(float(r2_score(yr_te, rp)), 4),
                    "dataset_rows": int(len(df)), "is_synthetic": bool(is_synthetic)})

    joblib.dump({"model": best_model, "name": best_name, "features": FEATURES, "labels": LABELS},
                os.path.join(ml_dir, "dropout_model.pkl"), compress=3)
    joblib.dump({"model": reg, "name": "Random Forest Regressor", "features": FEATURES},
                os.path.join(ml_dir, "performance_model.pkl"), compress=3)
    with open(os.path.join(ml_dir, "metrics.json"), "w") as fh:
        json.dump({"best_classifier": best_name, "metrics": metrics,
                   "is_synthetic": bool(is_synthetic),
                   "note": "Synthetic development data — not real student outcomes." if is_synthetic else "Trained on uploaded dataset."}, fh, indent=2)
    return {"best_classifier": best_name, "metrics": metrics, "rows": int(len(df)),
            "is_synthetic": bool(is_synthetic)}


if __name__ == "__main__":
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    df = generate_synthetic()
    os.makedirs(os.path.join(root, "datasets"), exist_ok=True)
    df.to_csv(os.path.join(root, "datasets", "sample_students.csv"), index=False)
    print(train_all(df, os.path.join(root, "ml_models"), is_synthetic=True))
