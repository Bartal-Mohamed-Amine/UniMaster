import { put } from './api.js';
import { $, $$, activityList, animate, animatePage, count, date, errorLine, facts, field, fill, html, icon, name, notify, onSubmit, openPage, text, width } from './ui.js';
import { futureGpa, summarise } from './progress.js';

const data = await openPage();
const { user } = data;
const student = user.role === 'student';
const me = summarise(data);
const unlocked = me.badges.filter((b) => b.unlocked);

function header() {
    text('#full-name', name(user));
    text('#initials', `${user.first_name[0]}${user.last_name[0]}`.toUpperCase());
    text('#headline', student
        ? [user.major || 'No major yet', user.year_level && `Year ${user.year_level}`].filter(Boolean).join(' • ')
        : user.role === 'teacher' ? 'Teacher' : 'Administrator');
}
header();

const number = (value, label, color) => html`<div class="text-center"><div class="text-2xl font-bold ${color}">${value}</div><div class="text-sm text-gray-600">${label}</div></div>`;
fill('#numbers', student ? html`
    ${number(me.gpa === null ? '–' : me.gpa.toFixed(1), 'Current GPA', 'text-blue-600')}
    ${number(me.earnedCredits, 'Credits Earned', 'text-green-600')}
    ${number(user.study_streak || 0, 'Study Streak', 'text-purple-600')}
    ${number(unlocked.length, 'Achievements', 'text-orange-600')}` : html`
    ${number(data.courses.length, 'Courses', 'text-blue-600')}
    ${number(data.students, 'Enrolments', 'text-green-600')}
    ${number(data.courses.flatMap((c) => c.quizzes).length, 'Quizzes', 'text-purple-600')}
    ${number(data.submissions.filter((s) => s.grade === null).length, 'To Grade', 'text-orange-600')}`);

$('#edit-profile').onclick = () => {
    fill('#edit-slot', html`<form id="profile-form" class="profile-card rounded-xl shadow-lg p-6 mb-8 space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${field('First name', html`<input class="field" name="first_name" value="${user.first_name}" required maxlength="100">`)}
            ${field('Last name', html`<input class="field" name="last_name" value="${user.last_name}" required maxlength="100">`)}
            ${student ? html`${field('Major', html`<input class="field" name="major" value="${user.major}" maxlength="100">`)}
            ${field('Year', html`<input class="field" name="year_level" type="number" min="1" max="8" value="${user.year_level}">`)}` : ''}</div>
        ${errorLine}<button type="submit" class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">Save</button></form>`);
    $('#profile-form input').focus();
    onSubmit('#profile-form', async (f) => {
        const { user: saved } = await put('/auth/profile', student ? { ...f, major: f.major || null, year_level: Number(f.year_level) || null } : f);
        Object.assign(user, saved);
        header();
        fill('#edit-slot', html``);
        notify('Profile saved');
    });
};

if (student) studentArea(); else {
    $('#student-area').hidden = true;
    $$('[data-transcript]').forEach((b) => { b.hidden = true; });
}

function studentArea() {
    text('#overall', `${me.progress}%`);
    width('#overall-bar', me.progress);
    fill('#activity', activityList(me.activity.slice(0, 5)));

    text('#gpa', me.gpa === null ? '–' : me.gpa.toFixed(1));
    $('#gpa-ring').style.strokeDashoffset = 251.327 * (1 - (me.gpa ?? 0) / 4);
    fill('#gpa-courses', facts([...me.counted.map((c) => [c.title, `${c.letter} (${Math.round(c.average)}%)`]), ['Graded Credits', me.credits]]));
    onSubmit('#future', async (f) => {
        text('#future-result', `Your GPA would be ${futureGpa(me.gpa, me.credits, Number(f.gpa), Number(f.credits)).toFixed(2)}`);
    });

    const streak = user.study_streak || 0;
    text('#streak', streak);
    fill('#streak-facts', facts([
        ['Quizzes Finished', data.attempts.length],
        ['Work Handed In', data.submissions.length],
        ['Active Days This Week', me.week.filter((d) => d.count).length]
    ]));
    text('#streak-percent', `${Math.min(100, Math.round((streak / 30) * 100))}%`);
    width('#streak-bar', Math.min(100, (streak / 30) * 100));

    fill('#badges', html`${me.badges.map((b) => html`<button class="achievement-badge ${b.unlocked ? 'text-white' : 'locked text-gray-500'} rounded-full w-16 h-16 flex items-center justify-center" title="${b.name}: ${b.rule}" aria-label="${b.name}, ${b.unlocked ? 'unlocked' : 'locked'}. ${b.rule}">${icon(b.icon, 'w-8 h-8')}</button>`)}`);
    $$('.achievement-badge').forEach((button, i) => {
        const { name: title, rule, unlocked: done } = me.badges[i];
        button.onclick = () => {
            notify(`${title}: ${rule}`, done ? 'success' : 'info');
            if (done) animate({ targets: button, scale: [1, 1.2, 1], duration: 700 });
        };
    });
    width('#badge-bar', (unlocked.length / me.badges.length) * 100);
    text('#badge-count', `${unlocked.length} of ${me.badges.length} achievements unlocked`);

    $$('[data-transcript]').forEach((button) => {
        button.onclick = () => {
            const cell = (value) => `"${String(value ?? '').replace(/"/g, '""').replace(/^([=+@-])/, "'$1")}"`;
            const rows = [
                ['Student', name(user)], ['Date', date(new Date())], ['GPA', me.gpa?.toFixed(2) ?? ''], [],
                ['Code', 'Course', 'Credits', 'Progress', 'Average', 'Grade'],
                ...me.courses.map((c) => [c.course_code, c.title, c.credits, `${c.progress}%`, c.average === null ? '' : `${Math.round(c.average)}%`, c.letter])
            ];
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([`\ufeff${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv' }));
            link.download = 'transcript.csv';
            link.click();
            URL.revokeObjectURL(link.href);
        };
    });
    charts();
}

function charts() {
    if (!window.echarts) return;
    const colors = ['#2D4CC8', '#F5C257', '#42C3C3', '#0F1A30', '#8b5cf6'];
    const draw = (id, option) => {
        const chart = window.echarts.init($(id));
        chart.setOption({ color: colors, textStyle: { fontFamily: 'Inter, sans-serif' }, ...option });
        addEventListener('resize', () => chart.resize());
    };
    const grid = { left: 36, right: 12, top: 16, bottom: 28 };
    const day = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const recent = data.attempts.filter((a) => me.titles[a.quiz_id]).slice(-8);
    draw('#performance-chart', {
        grid, tooltip: { trigger: 'axis', formatter: ([p]) => `${window.echarts.format.encodeHTML(me.titles[recent[p.dataIndex].quiz_id].title)}: ${p.value}%` },
        xAxis: { type: 'category', data: recent.map((a) => day(a.end_time)) }, yAxis: { type: 'value', min: 0, max: 100 },
        series: [{ type: 'line', smooth: true, symbolSize: 8, data: recent.map((a) => Math.round(a.percentage)), areaStyle: { color: 'rgba(45, 76, 200, 0.1)' } }]
    });
    const departments = {};
    me.courses.forEach((c) => { departments[c.department || 'Other'] = (departments[c.department || 'Other'] || 0) + c.credits; });
    draw('#subject-chart', {
        tooltip: { trigger: 'item' }, legend: { bottom: 0, type: 'scroll' },
        series: [{ type: 'pie', radius: '60%', center: ['50%', '42%'], label: { show: false }, data: Object.entries(departments).map(([key, value]) => ({ name: key, value })) }]
    });
    draw('#study-hours-chart', {
        grid, tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: me.week.map((d) => d.day) }, yAxis: { type: 'value', minInterval: 1 },
        series: [{ type: 'bar', data: me.week.map((d) => d.count), itemStyle: { color: '#42C3C3', borderRadius: [4, 4, 0, 0] } }]
    });
    const done = me.assignments.filter((a) => a.work).length;
    draw('#assignment-chart', {
        tooltip: { trigger: 'item' }, legend: { bottom: 0 },
        series: [{ type: 'pie', radius: '65%', center: ['50%', '42%'], label: { show: false }, data: [
            { value: done, name: 'Completed', itemStyle: { color: '#22c55e' } },
            { value: me.open.length - me.overdue.length, name: 'Pending', itemStyle: { color: '#f59e0b' } },
            { value: me.overdue.length, name: 'Overdue', itemStyle: { color: '#ef4444' } }] }]
    });
}
animatePage();
