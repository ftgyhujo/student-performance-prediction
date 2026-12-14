from datetime import datetime, date
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()


class TimestampMixin:
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class User(TimestampMixin, db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum("admin", "teacher", "student"), nullable=False, default="student")
    is_active = db.Column(db.Boolean, default=True)
    student_id = db.Column(db.Integer, db.ForeignKey("students.id", ondelete="SET NULL"), nullable=True)

    def set_password(self, pw): self.password_hash = generate_password_hash(pw)
    def check_password(self, pw): return check_password_hash(self.password_hash, pw)
    def to_dict(self):
        return {"id": self.id, "name": self.name, "email": self.email, "role": self.role,
                "is_active": self.is_active, "student_id": self.student_id,
                "created_at": self.created_at.isoformat() if self.created_at else None}


class Teacher(TimestampMixin, db.Model):
    __tablename__ = "teachers"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"))
    department = db.Column(db.String(80))
    designation = db.Column(db.String(80))


class Student(TimestampMixin, db.Model):
    __tablename__ = "students"
    id = db.Column(db.Integer, primary_key=True)
    usn = db.Column(db.String(30), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(20))
    department = db.Column(db.String(80), nullable=False, index=True)
    semester = db.Column(db.Integer, nullable=False, index=True)
    academic_year = db.Column(db.String(20), default="2026-27")
    date_of_birth = db.Column(db.Date)
    gender = db.Column(db.String(20))
    admission_date = db.Column(db.Date, default=date.today)
    status = db.Column(db.Enum("active", "inactive", "graduated"), default="active")

    def to_dict(self, stats=None):
        d = {"id": self.id, "usn": self.usn, "full_name": self.full_name, "email": self.email,
             "phone": self.phone, "department": self.department, "semester": self.semester,
             "academic_year": self.academic_year,
             "date_of_birth": self.date_of_birth.isoformat() if self.date_of_birth else None,
             "gender": self.gender,
             "admission_date": self.admission_date.isoformat() if self.admission_date else None,
             "status": self.status,
             "created_at": self.created_at.isoformat() if self.created_at else None}
        if stats: d.update(stats)
        return d


class Subject(TimestampMixin, db.Model):
    __tablename__ = "subjects"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(20), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    department = db.Column(db.String(80))
    semester = db.Column(db.Integer)
    credits = db.Column(db.Integer, default=4)
    def to_dict(self): return {"id": self.id, "code": self.code, "name": self.name,
                               "department": self.department, "semester": self.semester, "credits": self.credits}


class Attendance(TimestampMixin, db.Model):
    __tablename__ = "attendance"
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = db.Column(db.Integer, db.ForeignKey("subjects.id", ondelete="SET NULL"))
    subject = db.Column(db.String(120), nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    total_classes = db.Column(db.Integer, nullable=False)
    present_classes = db.Column(db.Integer, nullable=False)
    @property
    def percentage(self):
        return round(self.present_classes / self.total_classes * 100, 2) if self.total_classes else 0
    def to_dict(self):
        s = db.session.get(Student, self.student_id)
        return {"id": self.id, "student_id": self.student_id,
                "student_name": s.full_name if s else None, "usn": s.usn if s else None,
                "subject": self.subject, "subject_id": self.subject_id, "semester": self.semester,
                "total_classes": self.total_classes, "present_classes": self.present_classes,
                "percentage": self.percentage}


class Marks(TimestampMixin, db.Model):
    __tablename__ = "marks"
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id = db.Column(db.Integer, db.ForeignKey("subjects.id", ondelete="SET NULL"))
    subject = db.Column(db.String(120), nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    internal1 = db.Column(db.Float, default=0)   # /50
    internal2 = db.Column(db.Float, default=0)   # /50
    assignment = db.Column(db.Float, default=0)  # /20 scaled in score calc
    practical = db.Column(db.Float, default=0)   # /50
    previous_semester = db.Column(db.Float, default=0)  # %
    assignment_completion = db.Column(db.Float, default=0)  # %
    @property
    def final_score(self):
        # Weighted 0-100: internals 50%, assignment 20%, practical 30%
        return round(((self.internal1 + self.internal2) / 100) * 50
                     + (min(self.assignment, 20) / 20) * 20
                     + (min(self.practical, 50) / 50) * 30, 2)
    def to_dict(self):
        s = db.session.get(Student, self.student_id)
        return {"id": self.id, "student_id": self.student_id,
                "student_name": s.full_name if s else None, "usn": s.usn if s else None,
                "subject": self.subject, "subject_id": self.subject_id, "semester": self.semester,
                "internal1": self.internal1, "internal2": self.internal2,
                "assignment": self.assignment, "practical": self.practical,
                "previous_semester": self.previous_semester,
                "assignment_completion": self.assignment_completion,
                "final_score": self.final_score, "failed": self.final_score < 40}


class SemesterResult(TimestampMixin, db.Model):
    __tablename__ = "semester_results"
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    semester = db.Column(db.Integer, nullable=False)
    percentage = db.Column(db.Float, nullable=False)
    sgpa = db.Column(db.Float)
    def to_dict(self): return {"id": self.id, "student_id": self.student_id, "semester": self.semester,
                               "percentage": self.percentage, "sgpa": self.sgpa}


class Prediction(TimestampMixin, db.Model):
    __tablename__ = "predictions"
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("students.id", ondelete="CASCADE"), index=True)
    prediction_type = db.Column(db.Enum("dropout", "performance"), nullable=False)
    risk_category = db.Column(db.String(20))          # Low / Medium / High
    risk_probability = db.Column(db.Float)
    predicted_score = db.Column(db.Float)
    performance_category = db.Column(db.String(30))
    input_features = db.Column(db.JSON)
    contributing_factors = db.Column(db.JSON)
    model_name = db.Column(db.String(80))
    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    def to_dict(self):
        s = db.session.get(Student, self.student_id) if self.student_id else None
        return {"id": self.id, "student_id": self.student_id,
                "student_name": s.full_name if s else None, "usn": s.usn if s else None,
                "prediction_type": self.prediction_type, "risk_category": self.risk_category,
                "risk_probability": self.risk_probability, "predicted_score": self.predicted_score,
                "performance_category": self.performance_category,
                "input_features": self.input_features, "contributing_factors": self.contributing_factors,
                "model_name": self.model_name,
                "created_at": self.created_at.isoformat() if self.created_at else None}


class Recommendation(TimestampMixin, db.Model):
    __tablename__ = "recommendations"
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    prediction_id = db.Column(db.Integer, db.ForeignKey("predictions.id", ondelete="SET NULL"))
    risk_category = db.Column(db.String(20))
    text = db.Column(db.Text, nullable=False)
    priority = db.Column(db.String(20), default="medium")
    is_done = db.Column(db.Boolean, default=False)
    def to_dict(self):
        s = db.session.get(Student, self.student_id)
        return {"id": self.id, "student_id": self.student_id,
                "student_name": s.full_name if s else None, "usn": s.usn if s else None,
                "prediction_id": self.prediction_id, "risk_category": self.risk_category,
                "text": self.text, "priority": self.priority, "is_done": self.is_done,
                "created_at": self.created_at.isoformat() if self.created_at else None}


class Notification(TimestampMixin, db.Model):
    __tablename__ = "notifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title = db.Column(db.String(160), nullable=False)
    message = db.Column(db.Text)
    is_read = db.Column(db.Boolean, default=False)
    def to_dict(self): return {"id": self.id, "title": self.title, "message": self.message,
                               "is_read": self.is_read,
                               "created_at": self.created_at.isoformat() if self.created_at else None}


class ActivityLog(TimestampMixin, db.Model):
    __tablename__ = "activity_logs"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    action = db.Column(db.String(200), nullable=False)
    details = db.Column(db.Text)
    def to_dict(self):
        u = db.session.get(User, self.user_id) if self.user_id else None
        return {"id": self.id, "user": u.name if u else "System", "action": self.action,
                "details": self.details,
                "created_at": self.created_at.isoformat() if self.created_at else None}


class ModelMetric(TimestampMixin, db.Model):
    __tablename__ = "model_metrics"
    id = db.Column(db.Integer, primary_key=True)
    model_name = db.Column(db.String(100), nullable=False)
    model_type = db.Column(db.String(30))
    accuracy = db.Column(db.Float)
    precision = db.Column("precision_score", db.Float)
    recall = db.Column("recall_score", db.Float)
    f1_score = db.Column(db.Float)
    mae = db.Column(db.Float); rmse = db.Column(db.Float); r2 = db.Column(db.Float)
    confusion_matrix = db.Column(db.JSON)
    dataset_rows = db.Column(db.Integer)
    is_synthetic = db.Column(db.Boolean, default=True)
    def to_dict(self):
        return {c.name: getattr(self, c.name) for c in self.__table__.columns
                if c.name not in ("created_at", "updated_at")} | {
                "created_at": self.created_at.isoformat() if self.created_at else None}
