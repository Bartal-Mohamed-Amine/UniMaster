import { post } from './api.js';
import { $, $$, activityList, animate, animateCounters, animatePage, count, facts, fill, html, icon, openPage, text, when } from './ui.js';
import { summarise } from './progress.js';

// ---------------------------------------------------------------- hero and background

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lines = ['Smart University Management', 'AI-Powered Learning', 'Next-Gen Education Platform'];
if (window.Typed && !still) {
    new window.Typed('#hero-typed-text', { strings: lines, typeSpeed: 50, backSpeed: 30, backDelay: 2000, loop: true, cursorChar: '|' });
} else text('#hero-typed-text', 'UniMaster');

const canvas = $('#aurora-canvas');
const ctx = canvas.getContext('2d');
// Two pixels are enough for a gradient this soft: CSS stretches it over the page
canvas.width = 64;
canvas.height = 64;
(function aurora(now = 0) {
    const time = now / 1600;
    const gradient = ctx.createLinearGradient(0, 0, 64, 64);
    gradient.addColorStop(0, `rgba(45, 76, 200, ${0.1 + Math.sin(time) * 0.05})`);
    gradient.addColorStop(0.5, `rgba(245, 194, 87, ${0.05 + Math.cos(time * 0.5) * 0.03})`);
    gradient.addColorStop(1, `rgba(66, 195, 195, ${0.08 + Math.sin(time * 0.7) * 0.04})`);
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    if (!still) requestAnimationFrame(aurora);
}());

// ---------------------------------------------------------------- numbers

const data = await openPage();
const { user, demo } = data;
const student = user.role === 'student';
const me = summarise(data);
const toGrade = data.submissions.filter((s) => s.grade === null);

const card = (value, label, note, color) => html`
    <div class="stats-card card-hover rounded-xl p-6 text-center animate-on-scroll">
        <div class="text-3xl font-bold ${color} mb-2 counter" data-target="${value}"></div>
        <div class="text-gray-600 font-medium">${label}</div>
        <div class="text-sm text-gray-500 mt-1">${note}</div>
    </div>`;
const unlocked = me.badges.filter((b) => b.unlocked);
fill('#stats', student ? html`
    ${card((me.gpa ?? 0).toFixed(1), 'Current GPA', me.gpa === null ? 'Starts with your first grade' : `Over ${count(me.credits, 'graded credit')}`, 'text-blue-600')}
    ${card(me.earnedCredits, 'Credits Earned', `${count(me.completed.length, 'course')} completed`, 'text-green-600')}
    ${card(me.courses.length, 'Active Courses', `${me.courses.filter((c) => c.progress && c.progress < 100).length} in progress`, 'text-purple-600')}
    ${card(unlocked.length, 'Achievements', `${me.badges.length - unlocked.length} left to unlock`, 'text-orange-600')}` : html`
    ${card(data.courses.length, 'Courses', 'That you teach', 'text-blue-600')}
    ${card(data.students, 'Enrolments', 'In all your courses', 'text-green-600')}
    ${card(data.courses.flatMap((c) => c.quizzes).length, 'Quizzes', `${count(data.courses.flatMap((c) => c.assignments).length, 'assignment')}`, 'text-purple-600')}
    ${card(toGrade.length, 'To Grade', 'Waiting for you', 'text-orange-600')}`);

const next = data.courses.flatMap((course) => course.assignments.map((a) => ({ ...a, course })))
    .filter((a) => new Date(a.due_date) > new Date()).sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
const deadlines = (student ? me.deadlines : next).slice(0, 4);
fill('#deadlines', deadlines.length ? html`${deadlines.map((a) => {
    const days = (new Date(a.due_date) - Date.now()) / 86400000;
    const color = days < 3 ? 'red' : days < 6 ? 'yellow' : 'blue';
    const [box, dot] = { red: ['bg-red-50', 'bg-red-500'], yellow: ['bg-yellow-50', 'bg-yellow-500'], blue: ['bg-blue-50', 'bg-blue-500'] }[color];
    return html`<a href="courses.html#${a.course.id}" class="flex items-center p-3 ${box} rounded-lg">
        <span class="w-3 h-3 ${dot} rounded-full mr-3"></span>
        <span class="flex-1"><span class="block font-medium text-gray-800 text-sm">${a.title}</span><span class="block text-xs text-gray-600">Due ${when(a.due_date)}</span></span></a>`;
})}` : html`<p class="text-sm text-gray-600">No deadline ahead.</p>`);

if (student) {
    fill('#activity', activityList(me.activity.slice(0, 4)));
    fill('#quick-stats', facts([
        ['Done This Week', count(me.week.reduce((sum, d) => sum + d.count, 0), 'task'), 'text-blue-600'],
        ['Assignments Due', `${me.deadlines.length} pending`, 'text-red-600'],
        ['Quiz Average', me.quizAverage === null ? 'No quiz yet' : `${Math.round(me.quizAverage)}%`, 'text-green-600'],
        ['Study Streak', count(user.study_streak || 0, 'day'), 'text-purple-600']
    ]));
    const colors = ['from-yellow-400 to-orange-500', 'from-green-400 to-teal-500', 'from-purple-400 to-pink-500'];
    fill('#achievements', unlocked.length ? html`${unlocked.slice(0, 3).map((b, i) => html`
        <div class="flex items-center p-3 bg-gray-50 rounded-lg">
            <div class="w-8 h-8 shrink-0 bg-gradient-to-r ${colors[i]} text-white rounded-full flex items-center justify-center mr-3">${icon(b.icon, 'w-4 h-4')}</div>
            <div class="flex-1"><p class="font-medium text-gray-800 text-sm">${b.name}</p><p class="text-xs text-gray-600">${b.rule}</p></div></div>`)}`
        : html`<p class="text-sm text-gray-600">Finish a quiz with 100% to unlock your first one.</p>`);
} else {
    const assignments = Object.fromEntries(data.courses.flatMap((c) => c.assignments.map((a) => [a.id, { ...a, course: c }])));
    fill('#activity', data.submissions.length ? html`${[...data.submissions].reverse().slice(0, 5).map((s) => html`
        <a href="courses.html#${assignments[s.assignment_id].course.id}" class="flex items-center p-3 ${s.grade === null ? 'bg-yellow-50' : 'bg-green-50'} rounded-lg">
            <span class="flex-1"><span class="block font-medium text-gray-800">${assignments[s.assignment_id].title}</span>
            <span class="block text-sm text-gray-600">${s.grade === null ? 'Waiting for a grade' : `Graded ${s.grade}/${assignments[s.assignment_id].total_marks}`} • ${when(s.submitted_at)}</span></span></a>`)}`
        : html`<p class="text-gray-600">Nobody has handed in work yet.</p>`);
    $('#quick-stats').parentElement.hidden = true;
    $('#achievements').parentElement.hidden = true;
}

// ---------------------------------------------------------------- assistant

const messages = $('#ai-chat-messages');
const input = $('#ai-chat-input');
const send = $('#ai-send-button');
if (demo) text('#ai-note', 'Demo: it knows a few topics. The real server uses OpenAI.');

function say(who, message) {
    const bubble = document.createElement('div');
    bubble.className = `chat-message ${who}-message`;
    bubble.textContent = message;
    messages.append(bubble);
    messages.scrollTop = messages.scrollHeight;
    animate({ targets: bubble, opacity: [0, 1], translateY: [20, 0] });
    return bubble;
}

async function ask() {
    const message = input.value.trim();
    if (!message || send.disabled) return;
    input.value = '';
    send.disabled = true;
    say('user', message);
    const typing = say('ai', '');
    typing.innerHTML = html`<span class="flex space-x-2">${[0, 0.1, 0.2].map((delay) => html`<span class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: ${delay}s"></span>`)}</span>`.html;
    try {
        const [{ response }] = await Promise.all([post('/ai/chat', { message }), new Promise((done) => { setTimeout(done, 600); })]);
        typing.remove();
        say('ai', response);
    } catch (problem) {
        typing.remove();
        say('ai', problem.status === 503 ? 'The assistant is switched off on this server: no OpenAI key is set.' : problem.message);
    }
    send.disabled = false;
}

say('ai', "Hello! I'm your AI teaching assistant. How can I help you learn today?");
send.onclick = ask;
input.onkeydown = (event) => { if (event.key === 'Enter') ask(); };
const starters = { 'Explain this': 'Explain binary search', 'Summarize file': 'Summarize this text: ', 'Generate quiz': 'Write 3 quiz questions about recursion', 'Ask anything': '' };
$$('.ai-quick-action').forEach((button) => {
    button.onclick = () => {
        input.value = starters[button.textContent.trim()];
        input.focus();
    };
});

animateCounters();
animatePage();
