import { get, post, put } from './api.js';
import { $, $$, animate, animatePage, count, date, errorLine, field, fill, html, icon, name, notify, onSubmit, openPage } from './ui.js';
import { summarise } from './progress.js';

let data = await openPage();
const { user } = data;
const student = user.role === 'student';
const state = { filter: 'all', words: '' };
let mine;
let courses;

async function load() {
    mine = new Map(summarise(data).courses.map((course) => [course.id, course]));
    const all = (await get('/courses?limit=100')).courses;
    // The courses you are in first, in the order you joined them
    courses = [...[...mine.values()].map((c) => ({ ...all.find((x) => x.id === c.id), ...c })), ...all.filter((c) => !mine.has(c.id))];
}

const kind = (course) => (!mine.has(course.id) ? 'open' : course.progress === 100 ? 'completed' : 'current');

const courseCard = (course) => html`
    <button data-course="${course.id}" class="course-card card-hover text-left w-full rounded-lg shadow-md p-6 flex flex-col">
        <span class="flex justify-between items-start gap-3 mb-4">
            <span class="course-title text-lg font-semibold text-gray-800">${course.title}</span>
            <span class="text-sm text-gray-500 whitespace-nowrap">${course.credits} credits</span></span>
        <span class="course-instructor block text-gray-600 mb-2">${name(course.instructor || user)}</span>
        <span class="block text-sm text-gray-500 mb-4 flex-1">${course.description}</span>
        <span class="flex justify-between items-center mb-4 w-full">
            <span class="text-sm text-gray-500">${course.course_code}, ${course.semester} ${course.year}</span>
            <span class="font-medium ${course.average >= 85 ? 'text-green-600' : 'text-gray-600'}">${!mine.has(course.id) ? 'Open to join' : student ? course.letter : 'You teach this'}</span></span>
        ${student && mine.has(course.id) ? html`<span class="block w-full mb-4">
            <span class="flex justify-between text-sm text-gray-600 mb-1"><span>Progress</span><span>${course.progress}%</span></span>
            <span class="block w-full bg-gray-200 rounded-full h-2"><span class="block bg-blue-600 h-2 rounded-full" style="width: ${course.progress}%"></span></span></span>` : ''}
        ${mine.has(course.id) ? html`<span class="flex justify-between text-sm text-gray-500 w-full">
            <span>${course.quizzes.length === 1 ? '1 quiz' : `${course.quizzes.length} quizzes`}</span><span>${count(course.assignments.length, 'assignment')}</span></span>` : ''}
    </button>`;

function draw() {
    const words = state.words.toLowerCase();
    const list = courses.filter((c) => (state.filter === 'all' || kind(c) === state.filter)
        && `${c.title} ${c.course_code} ${name(c.instructor)}`.toLowerCase().includes(words));
    fill('#courses-container', list.length ? html`${list.map(courseCard)}` : html`<p class="text-gray-600">No course here${words ? ` matches "${state.words}"` : ' yet'}.</p>`);
    $$('[data-course]').forEach((b) => { b.onclick = () => { location.hash = b.dataset.course; }; });
    animate({ targets: '.course-card', opacity: [0, 1], translateY: [20, 0], delay: (_, i) => i * 60, complete: () => $$('.course-card').forEach((c) => c.removeAttribute('style')) });
}

const refresh = async () => { data = { ...data, ...(await get('/users/overview')) }; await load(); draw(); };

$$('.course-filter').forEach((button) => {
    button.onclick = () => {
        $$('.course-filter').forEach((b) => {
            b.classList.toggle('active', b === button);
            ['bg-gray-100', 'text-gray-700', 'hover:bg-gray-200'].forEach((c) => b.classList.toggle(c, b !== button));
        });
        state.filter = button.dataset.filter;
        draw();
    };
});
$('#course-search').oninput = (event) => { state.words = event.target.value.trim(); draw(); };

// ---------------------------------------------------------------- one course

const modal = $('#course-modal');
let opener;
const close = () => { history.replaceState(null, '', location.pathname); modal.hidden = true; document.body.style.overflow = ''; opener?.focus(); };
modal.onclick = (event) => { if (event.target === modal) close(); };
addEventListener('keydown', (event) => {
    if (modal.hidden) return;
    if (event.key === 'Escape') close();
    if (event.key === 'Tab') { // keep the keyboard inside the dialog
        const stops = $$('button, a[href], input, textarea, select', modal).filter((el) => el.offsetParent && !el.disabled);
        const edge = event.shiftKey ? stops[0] : stops.at(-1);
        if (document.activeElement === edge) { event.preventDefault(); (event.shiftKey ? stops.at(-1) : stops[0]).focus(); }
    }
});

const primary = 'bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50';
const small = 'text-sm font-medium px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100';
const size = (bytes) => (bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);
const section = (title, button, body) => html`<section class="mb-8">
    <div class="flex justify-between items-center mb-4"><h3 class="text-lg font-semibold text-gray-800">${title}</h3>${button}</div>${body}</section>`;

async function openCourse(id) {
    const { course, enrolled, teaches } = await get(`/courses/${id}`);
    const inside = enrolled || teaches;
    const mark = mine.get(id);
    const works = inside ? await Promise.all(course.assignments.map((a) => get(`/courses/${id}/assignments/${a.id}/submissions`))) : [];
    const best = summarise(data).best;
    const reopen = async (message) => { notify(message); await refresh(); await openCourse(id); };

    const quizRow = (q) => html`<div class="material-item flex items-center justify-between gap-3 p-3 border rounded-lg">
        <div><p class="font-medium text-gray-800 text-sm">${q.title}</p>
            <p class="text-xs text-gray-500">${count(q.total_questions, 'question')}${q.time_limit ? `, ${q.time_limit} min` : ''}${q.quiz_type === 'practice' ? ', retake any time' : ', one attempt'}${q.is_published ? '' : ', draft'}</p></div>
        <a href="quiz.html#${q.id}" class="${small}">${teaches ? 'Results' : q.id in best ? `Best: ${Math.round(best[q.id])}%` : 'Start'}</a></div>`;

    const materialRow = (m) => html`<div class="material-item flex items-center justify-between gap-3 p-3 border rounded-lg">
        <div class="flex items-center text-red-500 min-w-0">${icon('file', 'w-5 h-5 mr-3 shrink-0')}<div class="min-w-0"><p class="font-medium text-gray-800 text-sm truncate">${m.title}</p><p class="text-xs text-gray-500">${size(m.file_size)}</p></div></div>
        <a href="${m.file_url}" download="${m.title}" class="${small}">Download</a></div>`;

    const workCard = (a, i) => {
        const sent = works[i].submissions;
        const own = sent[0];
        const closed = new Date() > new Date(a.due_date) && !a.allow_late_submission;
        const [label, color] = teaches ? [`${sent.length} handed in`, 'text-blue-600 bg-blue-50']
            : own?.grade != null ? [`${own.grade} / ${a.total_marks}`, 'text-green-700 bg-green-50']
                : own ? ['Submitted', 'text-blue-600 bg-blue-50'] : closed ? ['Missed', 'text-red-600 bg-red-50'] : ['Pending', 'text-yellow-700 bg-yellow-50'];
        return html`<div class="p-4 border rounded-lg ${color}">
            <div class="flex justify-between items-start mb-1"><h4 class="font-medium">${a.title}</h4><span class="text-sm font-medium whitespace-nowrap">${a.total_marks} pts</span></div>
            <p class="text-sm text-gray-600 mb-2">${a.description}</p>
            <div class="flex justify-between items-center text-sm"><span>Due: ${date(a.due_date)}</span><span class="status font-medium">${label}</span></div>
            ${teaches ? sent.map((s) => html`<form data-grade="${a.id}/submissions/${s.id}" class="mt-3 p-3 bg-white rounded-lg space-y-2 text-gray-800">
                    <p class="text-sm font-medium">${name(s.student)}</p><p class="text-sm text-gray-600 whitespace-pre-line">${s.content}</p>
                    <div class="grid grid-cols-3 gap-2 items-end">${field(`Out of ${a.total_marks}`, html`<input class="field" name="grade" type="number" min="0" max="${a.total_marks}" value="${s.grade}" required>`)}
                    <div class="col-span-2">${field('Feedback', html`<input class="field" name="feedback" value="${s.feedback}">`)}</div></div>
                    ${errorLine}<button type="submit" class="${primary} text-sm">Save grade</button></form>`)
                : own?.grade != null ? html`<p class="mt-2 text-sm text-gray-600">${own.feedback}</p>`
                    : closed ? '' : html`<form data-hand-in="${a.id}" class="mt-3 space-y-2">
                        <textarea class="field text-gray-800" name="content" rows="3" required aria-label="Your work" placeholder="Write or paste your work">${own?.content}</textarea>
                        ${errorLine}<button type="submit" class="${primary} text-sm">${own ? 'Hand in again' : 'Hand in'}</button></form>`}</div>`;
    };
    const none = (what) => html`<p class="text-sm text-gray-600">No ${what} yet.</p>`;
    const nextQuiz = course.quizzes.find((q) => !(q.id in best));

    fill('#course-detail', html`
    <div class="p-6 border-b flex justify-between items-start gap-4">
        <div><h2 id="modal-course-title" class="text-2xl font-bold text-gray-800 mb-2">${course.title}</h2>
            <p class="text-gray-600 mb-1">${name(course.instructor)}</p><p class="text-sm text-gray-500">${course.course_code}, ${course.semester} ${course.year}</p></div>
        <button id="close-modal" aria-label="Close" class="text-gray-400 hover:text-gray-600">${icon('close', 'w-6 h-6')}</button></div>
    <div class="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2">
            <p class="text-gray-600 mb-6">${course.description}</p>
            ${inside ? html`
                ${student ? html`<div class="mb-8"><div class="flex justify-between items-center mb-2"><h3 class="text-lg font-semibold text-gray-800">Course Progress</h3><span class="text-sm font-medium text-blue-600">${mark?.progress ?? 0}% Complete</span></div>
                    <div class="w-full bg-gray-200 rounded-full h-3"><div class="bg-gradient-to-r from-blue-500 to-purple-600 h-3 rounded-full" style="width: ${mark?.progress ?? 0}%"></div></div></div>` : ''}
                ${section('Quizzes', teaches ? html`<button id="new-quiz" class="${small}">New quiz</button>` : '', html`<div id="quiz-slot"></div><div class="space-y-2">${course.quizzes.length ? course.quizzes.map(quizRow) : none('quizzes')}</div>`)}
                ${section('Assignments', teaches ? html`<button id="new-work" class="${small}">New assignment</button>` : '', html`<div id="work-slot"></div><div class="space-y-3">${course.assignments.length ? course.assignments.map(workCard) : none('assignments')}</div>`)}
                ${section('Course Materials', '', html`<div class="space-y-2">${course.materials.length ? course.materials.map(materialRow) : none('materials')}</div>
                    ${teaches ? html`<form id="upload" class="mt-3 flex flex-wrap gap-2 items-center"><input class="text-sm" type="file" name="file" required aria-label="File to share"><button type="submit" class="${small}">Upload</button>${errorLine}</form>` : ''}`)}`
        : html`<p class="p-4 bg-blue-50 rounded-lg text-gray-700">Join to see the quizzes, assignments and materials.</p>`}
        </div>
        <aside class="space-y-6">
            <div class="grid grid-cols-2 gap-4">
                <div class="bg-blue-50 p-4 rounded-lg"><div class="text-2xl font-bold text-blue-600">${course.credits}</div><div class="text-sm text-gray-600">Credits</div></div>
                ${student ? html`<div class="bg-green-50 p-4 rounded-lg"><div class="text-2xl font-bold text-green-600">${mark?.average != null ? mark.letter : '–'}</div><div class="text-sm text-gray-600">Current Grade</div></div>` : ''}</div>
            <div class="bg-blue-50 rounded-lg p-4 space-y-2"><h4 class="font-semibold text-gray-800 mb-3">Quick Actions</h4>
                ${student && !enrolled ? html`<button id="enroll" class="w-full ${primary}">Join this course</button>` : ''}
                ${student && enrolled && nextQuiz ? html`<a href="quiz.html#${nextQuiz.id}" class="block text-center ${primary}">Continue Learning</a>` : ''}
                <a href="index.html#assistant" class="block text-center bg-purple-600 text-white py-2 px-4 rounded-lg hover:bg-purple-700 transition-colors font-medium">Ask the Assistant</a>
                ${student && course.instructor?.email ? html`<a href="mailto:${course.instructor.email}" class="block text-center bg-gray-600 text-white py-2 px-4 rounded-lg hover:bg-gray-700 transition-colors font-medium">Contact Instructor</a>` : ''}</div>
        </aside>
    </div>`);

    if (modal.hidden) {
        opener = document.activeElement;
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        animate({ targets: '#course-modal > div', scale: [0.9, 1], opacity: [0, 1], duration: 300 });
    }
    $('#close-modal').onclick = close;
    $('#close-modal').focus();

    const on = (selector, run) => { const el = $(selector); if (el) el.onclick = run; };
    on('#enroll', async () => { await post(`/courses/${id}/enroll`); reopen(`Welcome to ${course.title}`); });
    on('#new-quiz', () => quizForm(course, reopen));
    on('#new-work', () => {
        fill('#work-slot', html`<form id="work-form" class="p-4 mb-4 bg-gray-50 rounded-lg space-y-3">
            ${field('Title', html`<input class="field" name="title" required>`)}${field('Instructions', html`<textarea class="field" name="description" rows="3"></textarea>`)}
            <div class="grid grid-cols-2 gap-3">${field('Due', html`<input class="field" name="due_date" type="date" required>`)}${field('Marks', html`<input class="field" name="total_marks" type="number" min="1" value="20" required>`)}</div>
            ${errorLine}<button type="submit" class="${primary}">Publish</button></form>`);
        onSubmit('#work-form', async (f) => {
            await post(`/courses/${id}/assignments`, { ...f, total_marks: Number(f.total_marks), due_date: new Date(`${f.due_date}T23:59:00`).toISOString() });
            await reopen('Assignment published');
        });
        $('#work-form input').focus();
    });
    onSubmit('[data-hand-in]', async (f, form) => { await post(`/courses/${id}/assignments/${form.dataset.handIn}/submissions`, f); await reopen('Handed in'); });
    onSubmit('[data-grade]', async (f, form) => {
        await put(`/courses/${id}/assignments/${form.dataset.grade}/grade`, { grade: Number(f.grade), feedback: f.feedback });
        await reopen('Grade saved');
    });
    onSubmit('#upload', async (f, form) => { await post(`/courses/${id}/materials`, new FormData(form)); await reopen('File shared'); });
}

function quizForm(course, reopen) {
    const block = () => html`<fieldset class="p-3 bg-white border rounded-lg space-y-2">
        ${field('Question', html`<input class="field" data-q="text" required>`)}
        ${['A', 'B', 'C', 'D'].map((k) => html`<div class="flex items-center gap-2"><input type="radio" data-q="right" value="${k}" required aria-label="${k} is correct"><input class="field" data-q="${k}" placeholder="Answer ${k}" aria-label="Answer ${k}" required></div>`)}
        ${field('Explanation, shown after the quiz', html`<input class="field" data-q="why">`)}</fieldset>`;
    fill('#quiz-slot', html`<form id="quiz-form" class="p-4 mb-4 bg-gray-50 rounded-lg space-y-3">
        ${field('Title', html`<input class="field" name="title" required>`)}
        <div class="grid grid-cols-2 gap-3">${field('Minutes', html`<input class="field" name="time_limit" type="number" min="1" max="480" value="5" required>`)}
        ${field('Attempts', html`<select class="field" name="quiz_type"><option value="practice">Unlimited</option><option value="graded">One</option></select>`)}</div>
        <p class="text-sm text-gray-600">Select the correct answer of each question.</p><div id="questions" class="space-y-3"></div>
        ${errorLine}<div class="flex gap-3"><button type="button" id="more" class="${small}">Add a question</button><button type="submit" class="${primary}">Publish quiz</button></div></form>`);
    const list = $('#questions');
    const add = () => {
        list.insertAdjacentHTML('beforeend', block().html);
        $$('[type=radio]', list.lastElementChild).forEach((r) => { r.name = `right-${list.children.length}`; });
    };
    add();
    $('#more').onclick = add;
    $('#quiz-form input').focus();
    onSubmit('#quiz-form', async (f) => {
        const questions = [...list.children].map((set, i) => {
            const value = (key) => $(`[data-q=${key}]`, set).value.trim();
            return {
                question_type: 'multiple_choice', question_text: value('text'), order_index: i, marks: 1, explanation: value('why') || null,
                options: { A: value('A'), B: value('B'), C: value('C'), D: value('D') }, correct_answer: $('[data-q=right]:checked', set).value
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
        await reopen('Quiz published');
    });
}

// ---------------------------------------------------------------- new course

if (!student) {
    fill('#teacher-bar', html`<div class="mb-8"><button id="new-course" class="${primary}">New course</button><div id="course-slot"></div></div>`);
    $('#new-course').onclick = () => {
        fill('#course-slot', html`<form id="course-form" class="bg-white rounded-xl shadow-lg p-6 mt-4 space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">${field('Code', html`<input class="field" name="course_code" required maxlength="20" placeholder="DB301">`)}
            <div class="md:col-span-2">${field('Title', html`<input class="field" name="title" required maxlength="255">`)}</div></div>
            ${field('Description', html`<textarea class="field" name="description" rows="2"></textarea>`)}
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">${field('Department', html`<input class="field" name="department" maxlength="100">`)}
            ${field('Credits', html`<input class="field" name="credits" type="number" min="1" max="10" value="4" required>`)}
            ${field('Semester', html`<select class="field" name="semester"><option>Fall</option><option>Spring</option><option>Summer</option></select>`)}
            ${field('Year', html`<input class="field" name="year" type="number" min="2020" max="2050" value="${new Date().getFullYear()}" required>`)}</div>
            ${errorLine}<button type="submit" class="${primary}">Create course</button></form>`);
        onSubmit('#course-form', async (f) => {
            const { course } = await post('/courses', { ...f, credits: Number(f.credits), year: Number(f.year) });
            fill('#course-slot', html``);
            await refresh();
            location.hash = course.id;
        });
        $('#course-form input').focus();
    };
}

const follow = async () => {
    if (location.hash.length < 2) { if (!modal.hidden) close(); return; }
    try { await openCourse(location.hash.slice(1)); } catch (problem) { notify(problem.message, 'error'); }
};
addEventListener('hashchange', follow);
await load();
draw();
animatePage();
follow();
