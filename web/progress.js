// Turns the answer of GET /users/overview into progress, grades and achievements.
const DAY = 86400000;
const mean = (list) => (list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : null);
const SCALE = [[90, 'A', 4], [85, 'A-', 3.7], [80, 'B+', 3.3], [75, 'B', 3], [70, 'B-', 2.7], [65, 'C+', 2.3], [60, 'C', 2], [50, 'D', 1], [0, 'F', 0]];

export const letter = (average) => (average === null ? 'No grade' : SCALE.find(([from]) => average >= from)[1]);
export const points = (average) => SCALE.find(([from]) => average >= from)[2];

export function summarise({ user, courses, attempts, submissions }, now = Date.now()) {
    const best = {};
    for (const a of attempts) best[a.quiz_id] = Math.max(best[a.quiz_id] ?? 0, a.percentage);
    const work = Object.fromEntries(submissions.map((s) => [s.assignment_id, s]));

    const graded = courses.map((course) => {
        const tasks = course.quizzes.length + course.assignments.length;
        const done = course.quizzes.filter((q) => q.id in best).length + course.assignments.filter((a) => work[a.id]).length;
        const average = mean([
            ...course.quizzes.filter((q) => q.id in best).map((q) => best[q.id]),
            ...course.assignments.filter((a) => work[a.id]?.grade != null).map((a) => (work[a.id].grade / a.total_marks) * 100)
        ]);
        return { ...course, progress: tasks ? Math.round((done / tasks) * 100) : 0, average, letter: letter(average) };
    });

    const counted = graded.filter((c) => c.average !== null);
    const credits = counted.reduce((sum, c) => sum + c.credits, 0);
    const gpa = credits ? counted.reduce((sum, c) => sum + points(c.average) * c.credits, 0) / credits : null;
    const completed = graded.filter((c) => c.progress === 100);

    const assignments = courses.flatMap((course) => course.assignments.map((a) => ({ ...a, course, work: work[a.id] })));
    const open = assignments.filter((a) => !a.work);
    const titles = Object.fromEntries(courses.flatMap((course) => course.quizzes.map((q) => [q.id, { ...q, course }])));

    const activity = [
        ...attempts.filter((a) => titles[a.quiz_id]).map((a) => ({ type: 'quiz', at: a.end_time, title: `Completed ${titles[a.quiz_id].title}`, note: `Score: ${Math.round(a.percentage)}%` })),
        ...assignments.filter((a) => a.work).map((a) => ({ type: 'work', at: a.work.submitted_at, title: `Submitted ${a.title}`, note: a.work.grade != null ? `Grade: ${a.work.grade}/${a.total_marks}` : 'Waiting for a grade' }))
    ].sort((a, b) => new Date(b.at) - new Date(a.at));

    const week = [...Array(7)].map((_, i) => {
        const day = new Date(now - (6 - i) * DAY);
        return { day: day.toLocaleDateString('en', { weekday: 'short' }), count: activity.filter((a) => new Date(a.at).toDateString() === day.toDateString()).length };
    });

    const high = Object.values(best).filter((n) => n >= 90).length;
    const badge = (icon, name, rule, unlocked) => ({ icon, name, rule, unlocked });
    return {
        courses: graded, completed, credits, gpa, counted, assignments, open, activity, week, best, titles,
        earnedCredits: completed.reduce((sum, c) => sum + c.credits, 0),
        quizAverage: mean(attempts.map((a) => a.percentage)),
        progress: Math.round(mean(graded.map((c) => c.progress)) ?? 0),
        deadlines: open.filter((a) => new Date(a.due_date) > now).sort((a, b) => new Date(a.due_date) - new Date(b.due_date)),
        overdue: open.filter((a) => new Date(a.due_date) <= now && !a.allow_late_submission),
        badges: [
            badge('star', 'Perfect Score', '100% on a quiz', Object.values(best).some((n) => n === 100)),
            badge('trend', 'Study Streak', 'Study 3 days in a row', (user.study_streak || 0) >= 3),
            badge('people', 'On Time', 'Hand in 2 assignments', submissions.length >= 2),
            badge('check', 'Course Master', 'Finish everything in a course', completed.length > 0),
            badge('seal', 'Quiz Master', '90% or more on 5 quizzes', high >= 5),
            badge('star', 'Scholar', 'GPA of 3.5 or more over 12 credits', gpa >= 3.5 && credits >= 12)
        ]
    };
}

// GPA after `credits` more credits at an average of `expected`
export const futureGpa = (gpa, done, expected, credits) => ((gpa || 0) * done + expected * credits) / (done + credits);
