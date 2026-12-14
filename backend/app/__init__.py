import os, sys
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from config.config import Config
from .models import db


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    app.config["SQLALCHEMY_DATABASE_URI"] = Config.database_uri()
    # TiDB Cloud (free MySQL) requires TLS. Set DB_SSL=1 or use a tidbcloud host.
    if os.getenv("DB_SSL", "0") == "1" or "tidbcloud" in app.config["SQLALCHEMY_DATABASE_URI"]:
        opts = dict(app.config.get("SQLALCHEMY_ENGINE_OPTIONS") or {})
        opts["connect_args"] = {"ssl": {"check_hostname": False}}
        app.config["SQLALCHEMY_ENGINE_OPTIONS"] = opts
    origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}})
    JWTManager(app)
    db.init_app(app)

    from .routes.auth import bp as auth_bp, users_bp
    from .routes.students import bp as students_bp
    from .routes.academic import att_bp, marks_bp, subjects_bp
    from .routes.prediction import bp as prediction_bp, ml_bp
    from .routes.analytics import bp as analytics_bp
    from .routes.reports import bp as reports_bp
    for b in (auth_bp, users_bp, students_bp, att_bp, marks_bp, subjects_bp,
              prediction_bp, ml_bp, analytics_bp, reports_bp):
        app.register_blueprint(b)

    @app.get("/api/health")
    def health():
        return jsonify(status="ok", service="Student Performance & Dropout Prediction API",
                       database="mysql" if app.config["SQLALCHEMY_DATABASE_URI"].startswith("mysql") else "sqlite-demo-fallback")

    app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024  # 5 MB upload cap

    @app.after_request
    def security_headers(resp):
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return resp

    @app.errorhandler(404)
    def not_found(e): return jsonify(error="Not found"), 404

    @app.errorhandler(500)
    def server_error(e): return jsonify(error="Internal server error"), 500

    with app.app_context():
        os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
        os.makedirs(app.config["REPORT_FOLDER"], exist_ok=True)
        db.create_all()
        if os.getenv("SEED_DEMO", "1") == "1":
            from .services.seed import seed_if_empty
            seed_if_empty(app)
    return app
