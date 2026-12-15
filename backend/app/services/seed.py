"""Seed REAL data supplied by the user (2026-12-14):

- Student report (student_report_24IS041.xlsx): J Khajamainuddin, USN 24IS041,
  ISE, Semester 5, Attendance 75%, Internal Avg 65%, Assignment Avg 65%,
  Avg Final Score 65, Failed Subjects 0. The Marks/Attendance sheets in that
  file contained headers only, so per-subject rows below allocate the reported
  averages evenly across the real subjects — replace them with subject-wise
  records when available (edit via Attendance / Academic Performance pages).
- Timetable (SSIT, Dept. of ISE, Sem 5, Section A, Room 209, 2026-27):
  real subject codes/names/faculty listed in SUBJECTS.

No invented students are seeded. Admin/teacher/student login accounts are
system accounts; the student login is linked to the real student record.
"""
import os
import secrets
from datetime import date
from ..models import (db, User, Student, Subject, Attendance, Marks,
                      Prediction, Recommendation, ActivityLog)

# (code, name, faculty) — SSIT ISE Sem-5 timetable 2026-27, Section A
SUBJECTS = [
    ("22IS501", "Machine Learning Techniques", "Dr. Vani B V"),
    ("22IS502", "Embedded Systems and Internet of Things", "Mrs. Suma G R"),
    ("22IS503", "Computer Networks", "Mrs. Varamahalakshmi M"),
    ("22IS5PE41/43", "PE1: Advanced JAVA & J2EE / Cloud Computing",
     "Dr. Naveen Kumar A N / Mr. Abhinav N D"),
    ("22IE562", "IE (Management and Entrepreneurship)", "Mr. Punith K"),
    ("22IS507", "Dept Skill Lab III (MLT)", "Dr. BVV / LR / PNP / RKS"),
]

REAL_STUDENT = {
    "usn": "24IS041",
    "full_name": "J Khajamainuddin",
    "department": "Information Science and Engineering",
    "semester": 5,
    "academic_year": "2026-27",
    # Reported averages from student_report_24IS041.xlsx (Summary sheet)
    "attendance_percentage": 75,
    "internal_avg_percentage": 65,
    "assignment_avg_percentage": 65,
    "avg_final_score": 65,
    "failed_subjects": 0,
}


def _seed_password(env_name, email):
    """Password from env, else a random one printed once to the server log.

    Never fall back to a known default: this code is public, so a hardcoded
    seed password would be a known admin login after any DB reset.
    """
    pw = os.getenv(env_name)
    if pw:
        return pw
    pw = secrets.token_urlsafe(12)
    print(f"[seed] {env_name} not set — generated password for {email}: {pw}",
          flush=True)
    return pw


def seed_if_empty(app):
    if User.query.first():
        return
    admin = User(name="System Admin", email="admin@ssit.edu.in", role="admin")
    admin.set_password(_seed_password("ADMIN_PASSWORD", admin.email))
    teacher = User(name="Faculty", email="teacher@ssit.edu.in", role="teacher")
    teacher.set_password(_seed_password("TEACHER_PASSWORD", teacher.email))
    db.session.add_all([admin, teacher])

    for code, name, _faculty in SUBJECTS:
        db.session.add(Subject(code=code, name=name,
                               department="Information Science and Engineering",
                               semester=5, credits=4))
    db.session.flush()

    s = Student(usn=REAL_STUDENT["usn"], full_name=REAL_STUDENT["full_name"],
                email="student@ssit.edu.in",
                department=REAL_STUDENT["department"],
                semester=REAL_STUDENT["semester"],
                academic_year=REAL_STUDENT["academic_year"],
                admission_date=date(2024, 8, 1), status="active")
    db.session.add(s)
    db.session.flush()

    stu_user = User(name=s.full_name, email="student@ssit.edu.in",
                    role="student", student_id=s.id)
    stu_user.set_password(_seed_password("STUDENT_PASSWORD", stu_user.email))
    db.session.add(stu_user)

    # Per-subject rows allocated from the reported averages (see module docstring):
    # attendance 75% -> 30/40 classes; internal 65/100 -> IA1 32.5 + IA2 32.5;
    # assignment 65% -> 13/20; practical 65% -> 32.5/50; final score = 65.
    for _code, name, _faculty in SUBJECTS:
        db.session.add(Attendance(student_id=s.id, subject=name, semester=5,
                                  total_classes=40, present_classes=30))
        db.session.add(Marks(student_id=s.id, subject=name, semester=5,
                             internal1=32.5, internal2=32.5, assignment=13,
                             practical=32.5, previous_semester=65,
                             assignment_completion=65))
    db.session.flush()

    from ..ml.predict import predict_dropout, predict_performance
    from ..services.recommendations import contributing_factors, build_recommendations
    from ..routes.prediction import features_from_student

    f = features_from_student(s.id)
    drop = predict_dropout(app.config["ML_DIR"], f)
    perf = predict_performance(app.config["ML_DIR"], f)
    p = Prediction(student_id=s.id, prediction_type="dropout",
                   risk_category=drop["risk_category"],
                   risk_probability=drop["risk_probability"],
                   predicted_score=perf["predicted_score"],
                   performance_category=perf["performance_category"],
                   input_features=f, contributing_factors=contributing_factors(f),
                   model_name=drop["model_name"], created_by=admin.id)
    db.session.add(p)
    db.session.flush()
    for text, prio in build_recommendations(drop["risk_category"], f)[:4]:
        db.session.add(Recommendation(student_id=s.id, prediction_id=p.id,
                       risk_category=drop["risk_category"], text=text, priority=prio))

    db.session.add(ActivityLog(
        user_id=admin.id, action="Real data seeded",
        details="Student 24IS041 (report summary) + SSIT ISE Sem-5 timetable subjects; "
                "per-subject rows allocated from reported averages"))
    db.session.commit()
