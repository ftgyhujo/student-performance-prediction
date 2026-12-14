-- Sample records (optional; backend seed creates 60 demo students + accounts automatically)
USE student_prediction_db;
INSERT IGNORE INTO subjects (code, name, department, semester, credits) VALUES
('IS501','Machine Learning','Information Science',5,4),
('IS502','Database Management Systems','Information Science',5,4),
('IS701','Deep Learning','Information Science',7,4);
INSERT IGNORE INTO students (usn, full_name, email, phone, department, semester, academic_year, admission_date, status) VALUES
('1SS22IS901','Demo Student One','demo1@college.edu','9800000001','Information Science',5,'2026-27','2022-08-01','active'),
('1SS22IS902','Demo Student Two','demo2@college.edu','9800000002','Information Science',7,'2026-27','2022-08-01','active');
