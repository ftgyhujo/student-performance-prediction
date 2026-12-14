import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))
BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


class Config:
    SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-only-change-me-in-production-32chars")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-only-change-me-in-production-32chars")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=8)
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024
    UPLOAD_FOLDER = os.path.join(BASE, "uploads")
    REPORT_FOLDER = os.path.join(BASE, "reports")
    ML_DIR = os.getenv("ML_DIR") or os.path.abspath(os.path.join(BASE, "..", "ml_models"))
    DATASET_DIR = os.getenv("DATASET_DIR") or os.path.abspath(os.path.join(BASE, "..", "datasets"))
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 280}

    @staticmethod
    def database_uri():
        if os.getenv("DATABASE_URL"):
            url = os.getenv("DATABASE_URL")
            # Cloud MySQL (Aiven/Railway) gives mysql:// — SQLAlchemy needs the driver
            if url.startswith("mysql://"):
                url = "mysql+pymysql://" + url[len("mysql://"):]
            return url
        if os.getenv("USE_MYSQL", "0") == "1":
            user = os.getenv("MYSQL_USER", "root")
            pwd = os.getenv("MYSQL_PASSWORD", "")
            host = os.getenv("MYSQL_HOST", "localhost")
            port = os.getenv("MYSQL_PORT", "3306")
            db = os.getenv("MYSQL_DATABASE", "student_prediction_db")
            return f"mysql+pymysql://{user}:{pwd}@{host}:{port}/{db}?charset=utf8mb4"
        # Demo fallback so the project runs before MySQL is installed.
        # Same SQLAlchemy models/APIs; switch USE_MYSQL=1 for MySQL.
        os.makedirs(os.path.join(BASE, "instance"), exist_ok=True)
        return "sqlite:///" + os.path.join(BASE, "instance", "student_prediction.db")
