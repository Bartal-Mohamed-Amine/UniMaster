import { get, post } from './api.js';
import { $, $$, animate, animatePage, clock, count, facts, fill, html, icon, name, notify, openPage, text } from './ui.js';
import { summarise } from './progress.js';

const RING = 175.929; // circumference of the timer and progress circles
let data = await openPage();
const student = data.user.role === 'student';
let me = summarise(data);
let timer;
let current; // the quiz being taken

const show = (id) => {
    ['quiz-selection', 'quiz-interface', 'quiz-results'].forEach((s) => { $(`#${s}`).hidden = s !== id; });
    $('#history-section').hidden = id !== 'quiz-selection' || !student;
    if (id !== 'quiz-selection') $(`#${id}`).scrollIntoView();
};

// ---------------------------------------------------------------- choose

function list() {
    const quizzes = data.courses.flatMap((course) => course.quizzes.map((q) => ({ ...q, course })));
    fill('#quiz-subjects', quizzes.length ? html`${quizzes.map((q) => html`
        <div class="quiz-subject-card card-hover rounded-lg shadow-md p-6 flex flex-col">
            <p class="text-sm text-gray-500 mb-1">${q.course.title}</p>
            <h3 class="text-lg font-semibold text-gray-800 mb-2">${q.title}</h3>
            <p class="text-gray-600 mb-4 flex-1">${count(q.total_questions, 'question')}${q.time_limit ? `, ${count(q.time_limit, 'minute')}` : ''}${q.id in me.best ? `. Your best: ${Math.round(me.best[q.id])}%` : ''}</p>
            <button data-quiz="${q.id}" class="start-quiz self-start text-white px-4 py-2 rounded-lg">${student ? q.id in me.best ? 'Try Again' : 'Start Quiz' : 'See Results'}</button>
        </div>`)}` : html`<p class="text-gray-600 col-span-full text-center">${student ? 'Your courses have no quiz yet.' : 'You have not written a quiz yet.'} <a class="text-blue-600 font-medium" href="courses.html">Open the courses</a></p>`);
    $$('[data-quiz]').forEach((b) => { b.onclick = () => open(b.dataset.quiz); });

    const colors = [['bg-blue-100', 'text-blue-600'], ['bg-green-100', 'text-green-600'], ['bg-purple-100', 'text-purple-600']];
    const played = data.courses.map((course) => ({ course, scores: data.attempts.filter((a) => course.quizzes.some((q) => q.id === a.quiz_id)).map((a) => a.percentage) })).filter((c) => c.scores.length);
    fill('#quiz-history', played.length ? html`${played.map(({ course, scores }, i) => html`
        <div class="bg-white rounded-xl shadow-lg p-6">
            <div class="flex items-center justify-between mb-4"><h3 class="text-lg font-semibold text-gray-800">${course.title}</h3>
                <div class="w-12 h-12 shrink-0 ${colors[i % 3][0]} ${colors[i % 3][1]} rounded-full flex items-center justify-center">${icon('check', 'w-6 h-6')}</div></div>
            <div class="space-y-2">${facts([
        ['Quizzes Taken', scores.length],
        ['Average Score', `${Math.round(scores.reduce((a, b) => a + b) / scores.length)}%`, 'text-blue-600'],
        ['Best Score', `${Math.round(Math.max(...scores))}%`, 'text-green-600']])}</div></div>`)}`
        : html`<p class="text-gray-600 col-span-full text-center">Your scores will appear here after your first quiz.</p>`);
    show('quiz-selection');
}

const board = async (id) => {
    const { leaderboard } = await get(`/quizzes/${id}/leaderboard`);
    return leaderboard.length ? html`${leaderboard.map((a, i) => html`<li class="flex justify-between gap-4 p-2 rounded ${a.student.id === data.user.id ? 'bg-blue-50' : ''}">
        <span class="text-gray-800">${i + 1}. ${name(a.student)}</span><span class="text-gray-600">${clock(a.total_time)} <b class="ml-3 text-blue-600">${Math.round(a.percentage)}%</b></span></li>`)}`
        : html`<li class="text-gray-600">Nobody has finished it yet.</li>`;
};

async function open(id) {
    try {
        const { quiz, canAttempt, reason } = await get(`/quizzes/${id}`);
        if (!student) {
            notify(`${quiz.title}: see the leaderboard`, 'info');
            const slot = $(`[data-quiz="${CSS.escape(id)}"]`).parentElement;
            $('ol', slot)?.remove();
            slot.insertAdjacentHTML('beforeend', html`<ol class="mt-4 space-y-1 text-sm">${await board(id)}</ol>`.html);
            return;
        }
        if (!canAttempt) { notify(reason, 'info'); return; }
        const attempt = await post(`/quizzes/${id}/start`);
        quiz.questions.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
        current = {
            quiz, attempt, index: 0, answers: {}, sending: false,
            ends: quiz.time_limit ? new Date(attempt.start_time).getTime() + quiz.time_limit * 60000 : null
        };
        text('#quiz-subject-title', quiz.title);
        show('quiz-interface');
        clearInterval(timer);
        timer = setInterval(tick, 500);
        question();
        tick();
    } catch (problem) { notify(problem.message, 'error'); }
}

// ---------------------------------------------------------------- answer

function tick() {
    const { ends, quiz } = current;
    if (!ends) { text('#timer-display', 'No limit'); return; }
    const left = Math.max(0, (ends - Date.now()) / 1000);
    text('#timer-display', clock(left));
    $('#timer-circle-fill').style.strokeDashoffset = RING * (1 - left / (quiz.time_limit * 60));
    $('#timer-circle-fill').style.stroke = left < 30 ? '#ef4444' : '';
    if (left <= 0) finish();
}

function question() {
    const { quiz, index, answers } = current;
    const q = quiz.questions[index];
    const last = index === quiz.questions.length - 1;
    const answered = quiz.questions.filter((x) => answers[x.id]).length / quiz.questions.length;
    text('#quiz-progress-text', `Question ${index + 1} of ${quiz.questions.length}`);
    text('#progress-percentage', `${Math.round(answered * 100)}%`);
    $('#progress-circle-fill').style.strokeDashoffset = RING * (1 - answered);
    text('#quiz-question', q.question_text);

    const options = q.options ? Object.entries(q.options) : q.question_type === 'true_false' ? [['True', 'True'], ['False', 'False']] : null;
    fill('#quiz-options', options ? html`${options.map(([key, label], i) => html`
        <button data-key="${key}" aria-pressed="${answers[q.id] === key}" class="quiz-option ${answers[q.id] === key ? 'selected' : ''} block w-full text-left p-4 border rounded-lg">
            <span class="font-medium">${String.fromCharCode(65 + i)}.</span> ${label}</button>`)}`
        : html`<input id="typed" class="field" aria-label="Your answer" value="${answers[q.id]}">`);
    $$('[data-key]').forEach((b) => { b.onclick = () => { answers[q.id] = b.dataset.key; question(); $(`[data-key="${b.dataset.key}"]`).focus(); }; });
    const next = $('#next-question');
    const typed = $('#typed');
    if (typed) typed.oninput = () => { answers[q.id] = typed.value; next.disabled = !typed.value.trim(); };

    $('#prev-question').disabled = index === 0;
    next.disabled = !answers[q.id];
    next.textContent = last ? 'Finish Quiz' : 'Next Question';
    text('#skip-question', last ? 'Finish Without It' : 'Skip Question');
    $('#skip-question').hidden = Boolean(answers[q.id]);
}

const move = (step) => {
    if (current.index + step >= current.quiz.questions.length) { finish(); return; }
    current.index += step;
    question();
    animate({ targets: ['#quiz-question', '#quiz-options'], opacity: [0, 1], translateX: [step * 20, 0], duration: 300 });
};
$('#prev-question').onclick = () => move(-1);
$('#next-question').onclick = () => move(1);
$('#skip-question').onclick = () => move(1);

// ---------------------------------------------------------------- results

async function finish() {
    if (current.sending) return;
    current.sending = true;
    clearInterval(timer);
    const { quiz, attempt, answers } = current;
    let results;
    let late;
    try { ({ results, late } = await post(`/quizzes/attempts/${attempt.attempt_id}/submit`, { answers })); } catch (problem) {
        notify(problem.message, 'error');
        current.sending = false;
        return;
    }
    const byId = Object.fromEntries(results.questions.map((r) => [r.question_id, r]));
    const right = results.questions.filter((r) => r.is_correct).length;
    const score = Math.round(results.percentage);
    show('quiz-results');
    text('#final-score', `${score}%`);
    text('#correct-answers', `${right}/${results.questions.length}`);
    text('#time-taken', clock((Date.now() - new Date(attempt.start_time)) / 1000));
    text('#result-message', late ? 'Time was up, so no answers were counted.' : score === 100 ? 'Perfect! Every answer is right.' : score >= 60 ? 'Well done. Review the ones you missed.' : 'Not there yet. Read the explanations, then try again.');
    $('#retake-quiz').hidden = quiz.quiz_type !== 'practice';

    const label = (q, key) => q.options?.[key] ?? key;
    fill('#review', html`${quiz.questions.map((q, i) => {
        const r = byId[q.id];
        return html`<div class="quiz-option ${r.is_correct ? 'correct' : 'incorrect'} p-4 border rounded-lg">
            <p class="font-medium text-gray-800">${i + 1}. ${q.question_text}</p>
            <p class="text-sm text-gray-700 mt-1">${r.user_answer ? `You answered: ${label(q, r.user_answer)}` : 'No answer'}</p>
            ${r.is_correct ? '' : html`<p class="text-sm text-gray-700">Correct answer: ${label(q, r.correct_answer)}</p>`}
            ${r.explanation ? html`<p class="text-sm text-blue-700 mt-2">${r.explanation}</p>` : ''}</div>`;
    })}`);
    $('#review').hidden = true;
    text('#review-answers', 'Review Answers');

    window.echarts?.getInstanceByDom($('#performance-chart'))?.dispose();
    const chart = window.echarts?.init($('#performance-chart'));
    chart?.setOption({
        tooltip: { trigger: 'axis', formatter: ([p]) => `${p.name}: ${p.value ? 'right' : 'wrong'}` },
        grid: { left: 40, right: 20, top: 20, bottom: 30 },
        xAxis: { type: 'category', data: quiz.questions.map((_, i) => `Q${i + 1}`) },
        yAxis: { type: 'value', min: 0, max: 1, interval: 1, axisLabel: { formatter: (v) => (v ? 'Right' : 'Wrong') } },
        series: [{ type: 'bar', barMaxWidth: 60, barMinHeight: 6, data: quiz.questions.map((q) => ({ value: byId[q.id].is_correct ? 1 : 0, itemStyle: { color: byId[q.id].is_correct ? '#22c55e' : '#ef4444' } })) }]
    });
    animate({ targets: '#quiz-results .quiz-container', scale: [0.9, 1], opacity: [0, 1] });
    [data] = await Promise.all([get('/users/overview'), board(quiz.id).then((rows) => fill('#leaderboard', rows))]);
    me = summarise(data);
}
$('#review-answers').onclick = () => {
    $('#review').hidden = !$('#review').hidden;
    text('#review-answers', $('#review').hidden ? 'Review Answers' : 'Hide Answers');
    if (!$('#review').hidden) $('#review').scrollIntoView({ block: 'nearest' });
};
$('#retake-quiz').onclick = () => open(current.quiz.id);
$('#try-another-quiz').onclick = () => { list(); $('#quiz-selection').scrollIntoView(); };

if (!student) text('#quiz-selection h2', 'Your Quizzes');
list();
animatePage();
if (location.hash.length > 1) {
    const id = location.hash.slice(1);
    history.replaceState(null, '', location.pathname);
    open(id);
}
