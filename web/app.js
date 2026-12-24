import { connect, get, post, put, setToken, signedIn } from './api.js';

const main = document.querySelector('main');
let user = null;
let isDemo = false;
let timer = null;

// Tagged template that escapes every value. raw() marks markup built here.
const raw = (html) => ({ html });
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const html = (parts, ...values) => raw(parts.reduce((out, part, i) => {
    const value = values[i - 1];
    const text = Array.isArray(value) ? value.map((v) => v.html ?? escape(v)).join('') : value?.html ?? escape(value);
    return out + text + part;
}));

const show = (view) => { main.innerHTML = view.html; main.scrollTo?.(0, 0); };
const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
const date = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const name = (person) => (person ? `${person.first_name} ${person.last_name}` : 'No teacher yet');
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const percent = (n) => `${Math.round(n)}%`;

function toast(message) {
    const box = document.querySelector('#toast');
    box.textContent = message;
    box.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => box.classList.remove('on'), 3500);
}

// Runs a form's handler once, with its fields as an object, and reports errors in place
function onSubmit(selector, handler) {
    document.querySelectorAll(selector).forEach((form) => form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = form.querySelector('[type=submit]');
        const error = form.querySelector('.error');
        button.disabled = true;
        if (error) error.textContent = '';
        try {
            await handler(Object.fromEntries(new FormData(form)), form);
        } catch (problem) {
            if (error) error.textContent = problem.message; else toast(problem.message);
        }
        button.disabled = false;
    }));
}

const field = (label, input) => html`<label class="field"><span>${label}</span>${input}</label>`;

// ---------------------------------------------------------------- sign in

function signInView(creating = false) {
    show(html`
    <section class="welcome">
        <div class="pitch">
            <h1>One campus for courses, quizzes and grades</h1>
            <p>Teachers publish, students learn, and everyone sees where they stand.</p>
        </div>
        <form class="card" id="auth">
            <h2>${creating ? 'Create your account' : 'Sign in'}</h2>
            ${creating ? html`<div class="row">
                ${field('First name', html`<input name="first_name" required autocomplete="given-name">`)}
                ${field('Last name', html`<input name="last_name" required autocomplete="family-name">`)}</div>` : ''}
            ${field('Email', html`<input name="email" type="email" required autocomplete="email">`)}
            ${field('Password', html`<input name="password" type="password" required minlength="8" autocomplete="${creating ? 'new-password' : 'current-password'}">`)}
            <p class="error" role="alert"></p>
            <button class="primary" type="submit">${creating ? 'Create account' : 'Sign in'}</button>
            <button class="link" type="button" id="swap">${creating ? 'I already have an account' : 'Create an account'}</button>
            ${isDemo ? html`<div class="try"><p>Or look around with a sample account:</p>
                <button type="button" data-as="student">As a student</button>
                <button type="button" data-as="teacher">As a teacher</button></div>` : ''}
        </form>
    </section>`);

    const enter = (data) => { setToken(data.token); user = data.user; header(); go('#/'); };
    onSubmit('#auth', async (fields) => enter(await post(creating ? '/auth/register' : '/auth/login', fields)));
    document.querySelector('#swap').onclick = () => signInView(!creating);
    document.querySelectorAll('[data-as]').forEach((button) => {
        button.onclick = async () => enter(await post('/auth/login', { email: `${button.dataset.as}@demo.unimaster`, password: 'demo-password' }));
    });
}

function header() {
    document.querySelector('nav').innerHTML = user ? html`
        <a href="#/">Home</a><a href="#/courses">Courses</a>
        <button id="out">Sign out</button>`.html : '';
    const out = document.querySelector('#out');
    if (out) out.onclick = () => { setToken(null); user = null; header(); signInView(); };
    document.querySelector('#demo').hidden = !isDemo;
}

// ---------------------------------------------------------------- home

const courseCard = (course) => html`
    <a class="course" href="#/course/${course.id}" style="--h:${[...course.course_code].reduce((sum, c, i) => sum + c.charCodeAt(0) * (i + 1), 0) % 6}">
        <span class="code">${course.course_code}</span>
        <h3>${course.title}</h3>
        <p>${name(course.instructor || user)}</p>
        <p>${course.semester} ${course.year}, ${course.credits} credits</p>
    </a>`;

async function homeView() {
    const teacher = user.role !== 'student';
    const [{ courses }, stats, past] = await Promise.all([
        get('/courses/my-courses'),
        teacher ? null : get('/users/dashboard'),
        teacher ? null : get('/quizzes/history')
    ]);
    show(html`
    <h1>Hello, ${user.first_name}</h1>
    ${stats ? html`<dl class="stats">
        <div><dt>Day streak</dt><dd>${stats.dashboard.studyStreak}</dd></div>
        <div><dt>Quizzes finished</dt><dd>${stats.dashboard.totalQuizzes}</dd></div>
        <div><dt>Average score</dt><dd>${percent(stats.dashboard.averageScore)}</dd></div>
    </dl>` : ''}
    <div class="title"><h2>${teacher ? 'Courses you teach' : 'Your courses'}</h2>
        ${teacher ? html`<button class="primary" id="new-course">New course</button>` : html`<a class="button" href="#/courses">Find a course</a>`}</div>
    <div id="form"></div>
    <div class="grid">${courses.length ? courses.map(courseCard) : html`<p class="empty">${teacher ? 'Create your first course to begin.' : 'You are not enrolled yet. Pick a course to begin.'}</p>`}</div>
    ${past?.history.length ? html`<h2>Recent results</h2><ul class="list">${past.history.map((a) => html`
        <li><span><b>${a.quiz.title}</b><br>${a.quiz.course.title}, ${date(a.end_time)}</span>
            <span class="bar" style="--p:${Math.round(a.percentage)}%"></span><b>${percent(a.percentage)}</b></li>`)}</ul>` : ''}`);

    const button = document.querySelector('#new-course');
    if (button) button.onclick = () => {
        document.querySelector('#form').innerHTML = html`<form class="card" id="course-form">
            <h3>New course</h3>
            <div class="row">${field('Code', html`<input name="course_code" required maxlength="20" placeholder="DB301">`)}
            ${field('Title', html`<input name="title" required maxlength="255">`)}</div>
            ${field('Description', html`<textarea name="description" rows="2"></textarea>`)}
            <div class="row">${field('Credits', html`<input name="credits" type="number" min="1" max="10" value="4" required>`)}
            ${field('Semester', html`<select name="semester"><option>Fall</option><option>Spring</option><option>Summer</option></select>`)}
            ${field('Year', html`<input name="year" type="number" min="2020" max="2050" value="${new Date().getFullYear()}" required>`)}</div>
            <p class="error" role="alert"></p><button class="primary" type="submit">Create course</button></form>`.html;
        onSubmit('#course-form', async (f) => {
            const { course } = await post('/courses', { ...f, credits: Number(f.credits), year: Number(f.year) });
            go(`#/course/${course.id}`);
        });
    };
}

async function coursesView() {
    show(html`<h1>Courses</h1>
        <input id="search" type="search" placeholder="Search by title or code" aria-label="Search courses">
        <div class="grid" id="results"></div>`);
    const load = async (words = '') => {
        const { courses } = await get(`/courses?search=${encodeURIComponent(words)}`);
        document.querySelector('#results').innerHTML = (courses.length
            ? html`${courses.map(courseCard)}` : html`<p class="empty">No course matches "${words}".</p>`).html;
    };
    let wait;
    document.querySelector('#search').oninput = (e) => { clearTimeout(wait); wait = setTimeout(() => load(e.target.value.trim()), 250); };
    await load();
}

// ---------------------------------------------------------------- course

async function courseView(id) {
    const { course, enrolled, teaches } = await get(`/courses/${id}`);
    const works = enrolled || teaches
        ? await Promise.all(course.assignments.map((a) => get(`/courses/${id}/assignments/${a.id}/submissions`))) : [];

    const assignment = (a, i) => {
        const { submissions } = works[i];
        const mine = submissions[0];
        const closed = new Date() > new Date(a.due_date) && !a.allow_late_submission;
        return html`<article class="card">
            <h3>${a.title}</h3><p>${a.description}</p><p class="soft">Due ${date(a.due_date)}, ${a.total_marks} marks</p>
            ${teaches ? submissions.map((s) => html`<form class="work" data-grade="${a.id}/submissions/${s.id}">
                    <b>${name(s.student)}</b><blockquote>${s.content}</blockquote>
                    <div class="row">${field(`Grade out of ${a.total_marks}`, html`<input name="grade" type="number" min="0" max="${a.total_marks}" value="${s.grade}" required>`)}
                    ${field('Feedback', html`<input name="feedback" value="${s.feedback}">`)}<button type="submit">Save</button></div>
                    <p class="error" role="alert"></p></form>`)
                : mine?.grade != null ? html`<p class="grade"><b>${mine.grade} / ${a.total_marks}</b> ${mine.feedback}</p>`
                : closed ? html`<p class="soft">The deadline has passed.</p>`
                : html`<form data-hand-in="${a.id}">${field(mine ? 'Your work (handed in, you can still revise it)' : 'Your work', html`<textarea name="content" rows="4" required>${mine?.content}</textarea>`)}
                    <p class="error" role="alert"></p><button class="primary" type="submit">${mine ? 'Hand in again' : 'Hand in'}</button></form>`}
            ${teaches && !submissions.length ? html`<p class="soft">Nobody has handed in work yet.</p>` : ''}
        </article>`;
    };

    show(html`
    <header class="hero"><span class="code">${course.course_code}</span><h1>${course.title}</h1><p>${course.description}</p>
        <p>${name(course.instructor)}, ${course.semester} ${course.year}, ${course.credits} credits</p>
        ${user.role === 'student' && !enrolled ? html`<button class="primary" id="enroll">Join this course</button>` : ''}</header>
    ${enrolled || teaches ? html`
        <div class="title"><h2>Quizzes</h2>${teaches ? html`<button id="new-quiz">New quiz</button>` : ''}</div><div id="quiz-slot"></div>
        <ul class="list">${course.quizzes.length ? course.quizzes.map((q) => html`<li><span><b>${q.title}</b><br>${count(q.total_questions, 'question')}${q.time_limit ? `, ${q.time_limit} min` : ''}${q.quiz_type === 'practice' ? ', retake any time' : ', one attempt'}${q.is_published ? '' : ', draft'}</span>
            <a class="button" href="#/quiz/${q.id}">${teaches ? 'Results' : 'Open'}</a></li>`) : html`<li>No quizzes yet.</li>`}</ul>
        <div class="title"><h2>Assignments</h2>${teaches ? html`<button id="new-work">New assignment</button>` : ''}</div><div id="work-slot"></div>
        ${course.assignments.length ? course.assignments.map(assignment) : html`<p class="empty">No assignments yet.</p>`}` : html`<p class="empty">Join to see the quizzes and assignments.</p>`}`);

    const on = (selector, run) => { const el = document.querySelector(selector); if (el) el.onclick = run; };
    on('#enroll', async () => { await post(`/courses/${id}/enroll`); toast(`Welcome to ${course.title}`); courseView(id); });
    onSubmit('[data-hand-in]', async (f, form) => {
        await post(`/courses/${id}/assignments/${form.dataset.handIn}/submissions`, f);
        toast('Handed in'); courseView(id);
    });
    onSubmit('[data-grade]', async (f, form) => {
        await put(`/courses/${id}/assignments/${form.dataset.grade}/grade`, { grade: Number(f.grade), feedback: f.feedback });
        toast('Grade saved');
    });
    on('#new-work', () => {
        document.querySelector('#work-slot').innerHTML = html`<form class="card" id="work-form"><h3>New assignment</h3>
            ${field('Title', html`<input name="title" required>`)}${field('Instructions', html`<textarea name="description" rows="3"></textarea>`)}
            <div class="row">${field('Due', html`<input name="due_date" type="date" required>`)}${field('Marks', html`<input name="total_marks" type="number" min="1" value="20" required>`)}</div>
            <p class="error" role="alert"></p><button class="primary" type="submit">Publish</button></form>`.html;
        onSubmit('#work-form', async (f) => {
            await post(`/courses/${id}/assignments`, { ...f, total_marks: Number(f.total_marks), due_date: new Date(`${f.due_date}T23:59:00`).toISOString() });
            courseView(id);
        });
    });
    on('#new-quiz', () => quizForm(course));
}

function quizForm(course) {
    const block = () => html`<fieldset>
        ${field('Question', html`<input data-q="text" required>`)}
        ${['A', 'B', 'C', 'D'].map((k) => html`<label class="option"><input type="radio" data-q="right" value="${k}" required aria-label="${k} is correct"><input data-q="${k}" placeholder="Answer ${k}" required></label>`)}</fieldset>`;
    const slot = document.querySelector('#quiz-slot');
    slot.innerHTML = html`<form class="card" id="quiz-form"><h3>New quiz</h3>
        <div class="row">${field('Title', html`<input name="title" required>`)}${field('Minutes', html`<input name="time_limit" type="number" min="1" max="480" value="5" required>`)}
        ${field('Attempts', html`<select name="quiz_type"><option value="practice">Unlimited</option><option value="graded">One</option></select>`)}</div>
        <p class="soft">Mark the correct answer of each question.</p><div id="questions"></div>
        <p class="error" role="alert"></p><button type="button" id="more">Add a question</button> <button class="primary" type="submit">Publish quiz</button></form>`.html;
    const list = slot.querySelector('#questions');
    const add = () => {
        list.insertAdjacentHTML('beforeend', block().html);
        list.lastElementChild.querySelectorAll('[type=radio]').forEach((r) => { r.name = `right-${list.children.length}`; });
    };
    add();
    slot.querySelector('#more').onclick = add;
    onSubmit('#quiz-form', async (f) => {
        const questions = [...list.children].map((set, i) => {
            const value = (key) => set.querySelector(`[data-q=${key}]`).value.trim();
            return {
                question_type: 'multiple_choice', question_text: value('text'), order_index: i, marks: 1,
                options: { A: value('A'), B: value('B'), C: value('C'), D: value('D') },
                correct_answer: set.querySelector('[data-q=right]:checked').value
            };
        });
        const body = {
            course_id: course.id, title: f.title, quiz_type: f.quiz_type, time_limit: Number(f.time_limit),
            total_questions: questions.length, total_marks: questions.length
        };
        // Published last, so students never see a half-written quiz
        const { quiz } = await post('/quizzes', body);
        for (const q of questions) await post(`/quizzes/${quiz.id}/questions`, q);
        await put(`/quizzes/${quiz.id}`, { ...body, is_published: true });
        toast('Quiz published');
        courseView(course.id);
    });
}

// ---------------------------------------------------------------- quiz

async function quizView(id) {
    const [{ quiz, canAttempt, reason }, { leaderboard }] = await Promise.all([get(`/quizzes/${id}`), get(`/quizzes/${id}/leaderboard`)]);
    const student = user.role === 'student';
    show(html`
    <a class="back" href="#/course/${quiz.course_id}">${quiz.course.title}</a>
    <header class="hero"><h1>${quiz.title}</h1>
        <p>${count(quiz.total_questions, 'question')}${quiz.time_limit ? `, ${count(quiz.time_limit, 'minute')}. The clock keeps running if you leave.` : ''}</p>
        ${student ? canAttempt ? html`<button class="primary" id="start">Start</button>` : html`<p>${reason}.</p>` : ''}</header>
    <h2>Best results</h2>
    <ol class="list">${leaderboard.length ? leaderboard.map((a) => html`<li><span><b>${name(a.student)}</b><br>${clock(a.total_time)}</span><span class="bar" style="--p:${Math.round(a.percentage)}%"></span><b>${percent(a.percentage)}</b></li>`) : html`<li>Nobody has finished it yet.</li>`}</ol>`);
    const start = document.querySelector('#start');
    if (start) start.onclick = async () => {
        try { playQuiz(quiz, await post(`/quizzes/${id}/start`)); } catch (problem) { toast(problem.message); }
    };
}

function playQuiz(quiz, attempt) {
    const answers = {};
    let index = 0;
    const end = attempt.time_limit ? new Date(attempt.start_time).getTime() + attempt.time_limit * 60000 : null;

    const finish = async () => {
        clearInterval(timer);
        try { resultView(quiz, await post(`/quizzes/attempts/${attempt.attempt_id}/submit`, { answers })); } catch (problem) { toast(problem.message); }
    };
    const draw = () => {
        const q = quiz.questions[index];
        const last = index === quiz.questions.length - 1;
        const choices = q.options ? Object.entries(q.options) : q.question_type === 'true_false' ? [['True', 'True'], ['False', 'False']] : null;
        show(html`<section class="play">
            <div class="progress"><span style="width:${((index + 1) / quiz.questions.length) * 100}%"></span></div>
            <div class="title"><span>Question ${index + 1} of ${quiz.questions.length}</span><b id="clock" role="timer"></b></div>
            <h1>${q.question_text}</h1>
            ${choices ? html`<div class="choices">${choices.map(([key, text]) => html`<button data-key="${key}" aria-pressed="${answers[q.id] === key}">${text}</button>`)}</div>`
                : field('Your answer', html`<input id="typed" value="${answers[q.id]}">`)}
            <div class="title"><button id="prev" ${index ? '' : 'disabled'}>Back</button><button class="primary" id="next">${last ? 'Finish' : 'Next'}</button></div></section>`);
        tick();
        document.querySelectorAll('[data-key]').forEach((b) => { b.onclick = () => { answers[q.id] = b.dataset.key; draw(); }; });
        const typed = document.querySelector('#typed');
        if (typed) typed.oninput = () => { answers[q.id] = typed.value; };
        document.querySelector('#prev').onclick = () => { index -= 1; draw(); };
        document.querySelector('#next').onclick = () => { if (last) finish(); else { index += 1; draw(); } };
    };
    const tick = () => {
        if (!end) return;
        const left = (end - Date.now()) / 1000;
        const el = document.querySelector('#clock');
        if (!el) { clearInterval(timer); return; }
        el.textContent = clock(Math.max(0, left));
        el.classList.toggle('hurry', left < 30);
        if (left <= 0) finish();
    };
    draw();
    clearInterval(timer);
    timer = setInterval(tick, 500);
}

function resultView(quiz, { results, late }) {
    show(html`<section class="play">
        <header class="hero"><h1>${percent(results.percentage)}</h1><p>${late ? 'Time was up, so no answers were counted.' : `${results.score} of ${results.total_marks} marks`}</p></header>
        <h2>Your answers</h2>
        <ul class="review">${quiz.questions.map((q) => {
            const r = results.questions.find((x) => x.question_id === q.id);
            const text = (key) => q.options?.[key] ?? key;
            return html`<li class="${r.is_correct ? 'good' : 'bad'}"><b>${q.question_text}</b>
                <p>${r.user_answer ? `You answered: ${text(r.user_answer)}` : 'No answer'}</p>
                ${r.is_correct ? '' : html`<p>Correct: ${text(r.correct_answer)}</p>`}</li>`;
        })}</ul>
        <a class="button primary" href="#/course/${quiz.course_id}">Back to the course</a></section>`);
}

// ---------------------------------------------------------------- start

async function route() {
    clearInterval(timer);
    if (!user) return signInView();
    const [, page, id] = location.hash.split('/');
    try {
        if (page === 'courses') await coursesView();
        else if (page === 'course') await courseView(id);
        else if (page === 'quiz') await quizView(id);
        else await homeView();
    } catch (problem) {
        if (problem.status === 401) { setToken(null); user = null; header(); signInView(); } else {
            show(html`<h1>That did not work</h1><p>${problem.message}.</p><a class="button" href="#/">Go home</a>`);
        }
    }
    window.scrollTo(0, 0);
    return undefined;
}

({ demo: isDemo } = await connect());
if (signedIn()) {
    try { ({ user } = await get('/auth/profile')); } catch { setToken(null); }
}
header();
addEventListener('hashchange', route);
route();
