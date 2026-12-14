"""Personalized recommendations from the student's actual recorded data only."""


def contributing_factors(f):
    factors = []
    if f["attendance_percentage"] < 65:
        factors.append(f"Low attendance ({f['attendance_percentage']:.0f}%)")
    elif f["attendance_percentage"] < 80:
        factors.append(f"Attendance below target ({f['attendance_percentage']:.0f}%)")
    if f["internal_marks"] < 40:
        factors.append(f"Low internal marks ({f['internal_marks']:.0f}/100)")
    if f["assignment_completion"] < 60:
        factors.append(f"Low assignment completion ({f['assignment_completion']:.0f}%)")
    if f["failed_subjects"] > 0:
        factors.append(f"{int(f['failed_subjects'])} failed subject(s)")
    if f["previous_semester_score"] < 45:
        factors.append(f"Low previous-semester score ({f['previous_semester_score']:.0f}%)")
    if f.get("academic_trend", 0) < -5:
        factors.append("Declining academic trend")
    return factors or ["No major risk factors in recorded data"]


def build_recommendations(risk, f):
    recs = []
    if risk == "High":
        recs += [("Arrange a teacher-student counselling meeting", "high"),
                 ("Create a personalized study plan with weekly targets", "high"),
                 ("Provide additional academic support / remedial sessions", "high"),
                 ("Monitor academic progress every week", "medium")]
    elif risk == "Medium":
        recs += [("Focus on weak subjects with extra practice", "medium"),
                 ("Attend additional academic support sessions", "medium")]
    else:
        recs += [("Maintain current academic performance", "low"),
                 ("Continue regular attendance", "low"),
                 ("Complete assignments on time", "low")]
    if f["attendance_percentage"] < 80:
        recs.append((f"Improve attendance from {f['attendance_percentage']:.0f}% to at least 85%", "high" if f["attendance_percentage"] < 65 else "medium"))
    if f["assignment_completion"] < 80:
        recs.append(("Complete pending assignments and submit on schedule", "medium"))
    if f["failed_subjects"] > 0:
        recs.append(("Prioritise clearing failed subjects with faculty guidance", "high"))
    if f["internal_marks"] < 50:
        recs.append(("Revise internal-assessment topics and attempt previous papers", "medium"))
    # de-duplicate preserving order
    seen, out = set(), []
    for t, p in recs:
        if t not in seen:
            seen.add(t); out.append((t, p))
    return out
