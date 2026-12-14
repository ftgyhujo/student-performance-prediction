"""Seed realistic demo records (clearly demo data) + default accounts."""
import os, random
from datetime import date
from ..models import (db, User, Student, Subject, Attendance, Marks,
                      SemesterResult, Prediction, Recommendation, ActivityLog)

FIRST = ["Aarav", "Ananya", "Arjun", "Diya", "Kabir", "Meera", "Rohan", "Sneha", "Vikram", "Priya",
         "Aditya", "Kavya", "Rahul", "Ishita", "Nikhil", "Pooja", "Suraj", "Divya", "Manish", "Neha",
         "Kiran", "Anjali", "Varun", "Shruti", "Akash", "Riya", "Deepak", "Ankita", "Harsh", "Tanvi"]
LAST = ["Sharma", "Patel", "Reddy", "Nair", "Iyer", "Khan", "Gowda", "Rao", "Menon", "Das",
        "Kumar", "Singh", "Verma", "Shetty", "Pillai"]
DEPTS = ["Information Science", "Computer Science", "AI & ML", "Electronics"]
SUBJECTS = {
    5: [("IS501", "Machine Learning"), ("IS502", "Database Management Systems"),
        ("IS503", "Computer Networks"), ("IS504", "Web Technologies"), ("IS505", "Data Analytics")],
    7: [("IS701", "Deep Learning"), ("IS702", "Cloud Computing"),
        ("IS703", "Cyber Security"), ("IS704", "Big Data Analytics"), ("IS705", "Project Work")],
}


def seed_if_empty(app):
    if User.query.first():
        return
    rng = random.Random(42)
    admin = User(name="System Admin", email="admin@college.edu", role="admin")
    admin.set_password(os.getenv("ADMIN_PASSWORD", "Admin@123"))
    teacher = User(name="Dr. Faculty Demo", email="teacher@college.edu", role="teacher")
    teacher.set_password(os.getenv("TEACHER_PASSWORD", "Teacher@123"))
    db.session.add_all([admin, teacher])

    for sem, subs in SUBJECTS.items():
        for code, name in subs:
            db.session.add(Subject(code=code, name=name, department="Information Science",
                                   semester=sem, credits=4))
    db.session.flush()

    students = []
    for i in range(60):
        sem = 5 if i % 2 == 0 else 7
        name = f"{FIRST[i % len(FIRST)]} {LAST[(i * 7) % len(LAST)]}"
        s = Student(usn=f"1SS22IS{str(i + 1).zfill(3)}", full_name=name,
                    email=f"student{i + 1}@college.edu", phone=f"98{rng.randint(10000000, 99999999)}",
                    department=DEPTS[i % len(DEPTS)], semester=sem, academic_year="2026-27",
                    date_of_birth=date(2004, rng.randint(1, 12), rng.randint(1, 28)),
                    gender="Female" if i % 2 else "Male", admission_date=date(2022, 8, 1),
                    status="active")
        db.session.add(s); students.append(s)
    db.session.flush()

    # Demo student login linked to the first student record
    stu_user = User(name=students[0].full_name, email="student@college.edu",
                    role="student", student_id=students[0].id)
    stu_user.set_password(os.getenv("STUDENT_PASSWORD", "Student@123"))
    db.session.add(stu_user)

    from ..ml.predict import predict_dropout, predict_performance
    from ..services.recommendations import contributing_factors, build_recommendations

    for idx, s in enumerate(students):
        ability = rng.gauss(0.35, 1)
        if idx % 10 == 9: ability -= 1.6      # ensure some high-risk demo cases
        elif idx % 10 == 8: ability -= 0.8
        prev_base = max(25, min(97, 62 + ability * 14))
        for code, name in SUBJECTS[s.semester]:
            total = rng.randint(38, 48)
            att_pct = max(30, min(100, 80 + ability * 11 + rng.gauss(0, 7)))
            db.session.add(Attendance(student_id=s.id, subject=name, semester=s.semester,
                                      total_classes=total,
                                      present_classes=int(round(total * att_pct / 100))))
            internal = max(5, min(98, 60 + ability * 15 + rng.gauss(0, 8)))
            assign_comp = max(10, min(100, 68 + ability * 13 + rng.gauss(0, 9)))
            db.session.add(Marks(student_id=s.id, subject=name, semester=s.semester,
                                 internal1=round(internal / 2, 1), internal2=round(max(0, internal / 2 + rng.gauss(0, 3)), 1),
                                 assignment=round(assign_comp / 100 * 20, 1),
                                 practical=round(max(5, min(50, 32 + ability * 7 + rng.gauss(0, 4))), 1),
                                 previous_semester=round(max(20, min(98, prev_base + rng.gauss(0, 4))), 1),
                                 assignment_completion=round(assign_comp, 1)))
        for sem in range(max(1, s.semester - 3), s.semester):
            pct = max(25, min(98, prev_base + (sem - s.semester) * 2 + rng.gauss(0, 3)))
            db.session.add(SemesterResult(student_id=s.id, semester=sem,
                                          percentage=round(pct, 2), sgpa=round(pct / 10, 2)))
    db.session.flush()

    # Initial predictions so dashboard/risk charts show real DB rows immediately
    from ..routes.prediction import features_from_student
    for s in students:
        f = features_from_student(s.id)
        drop = predict_dropout(app.config["ML_DIR"], f)
        perf = predict_performance(app.config["ML_DIR"], f)
        p = Prediction(student_id=s.id, prediction_type="dropout",
                       risk_category=drop["risk_category"], risk_probability=drop["risk_probability"],
                       predicted_score=perf["predicted_score"],
                       performance_category=perf["performance_category"],
                       input_features=f, contributing_factors=contributing_factors(f),
                       model_name=drop["model_name"], created_by=admin.id)
        db.session.add(p); db.session.flush()
        for text, prio in build_recommendations(drop["risk_category"], f)[:4]:
            db.session.add(Recommendation(student_id=s.id, prediction_id=p.id,
                           risk_category=drop["risk_category"], text=text, priority=prio))

    db.session.add(ActivityLog(user_id=admin.id, action="System seeded",
                               details="Demo accounts, 60 students, attendance, marks and initial predictions created"))
    db.session.commit()
