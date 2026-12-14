import os
import joblib
import pandas as pd
from .train import FEATURES, generate_synthetic, train_all

_cache = {}


def _load(ml_dir, fname):
    path = os.path.join(ml_dir, fname)
    if not os.path.exists(path):
        # First run: train on labelled synthetic data so predictions work.
        train_all(generate_synthetic(), ml_dir, is_synthetic=True)
    if fname not in _cache or _cache[fname][0] != os.path.getmtime(path):
        _cache[fname] = (os.path.getmtime(path), joblib.load(path))
    return _cache[fname][1]


def _frame(features):
    row = {f: float(features.get(f, 0) or 0) for f in FEATURES}
    return pd.DataFrame([row], columns=FEATURES), row


def predict_dropout(ml_dir, features):
    bundle = _load(ml_dir, "dropout_model.pkl")
    X, row = _frame(features)
    model = bundle["model"]
    label = str(model.predict(X)[0])
    proba = {}
    if hasattr(model, "predict_proba"):
        for cls, p in zip(model.classes_, model.predict_proba(X)[0]):
            proba[str(cls)] = round(float(p) * 100, 2)
    return {"risk_category": label,
            "risk_probability": proba.get(label, 0),
            "probabilities": proba, "model_name": bundle["name"], "input_features": row}


def predict_performance(ml_dir, features):
    bundle = _load(ml_dir, "performance_model.pkl")
    X, row = _frame(features)
    score = float(max(0, min(100, bundle["model"].predict(X)[0])))
    cat = ("Excellent" if score >= 85 else "Good" if score >= 70 else
           "Average" if score >= 55 else "Needs Improvement" if score >= 40 else "At Risk")
    return {"predicted_score": round(score, 2), "performance_category": cat,
            "model_name": bundle["name"], "input_features": row}
