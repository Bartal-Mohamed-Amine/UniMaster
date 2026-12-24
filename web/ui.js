// Shared by every page: safe templates, session, navigation and animations.
import { connect, get, post, setToken, signedIn } from './api.js';

const raw = (html) => ({ html });
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Tagged template that escapes every value, so names and titles can never become markup
export const html = (parts, ...values) => raw(parts.reduce((out, part, i) => {
    const value = values[i - 1];
    const text = Array.isArray(value) ? value.map((v) => v.html ?? escape(v)).join('') : value?.html ?? escape(value);
    return out + text + part;
}));

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const fill = (selector, view) => { $(selector).innerHTML = view.html; };
export const text = (selector, value) => { $(selector).textContent = value; };
export const width = (selector, percent) => { $(selector).style.width = `${percent}%`; };

export const name = (person) => (person ? `${person.first_name} ${person.last_name}` : 'No teacher yet');
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const date = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function when(value) {
    const hours = (new Date(value) - Date.now()) / 3600000;
    if (Math.abs(hours) < 1) return hours < 0 ? 'just now' : 'within the hour';
    return Math.abs(hours) < 24 ? relative.format(Math.round(hours), 'hour') : relative.format(Math.round(hours / 24), 'day');
}

export function notify(message, type = 'success') {
    const box = document.createElement('div');
    box.setAttribute('role', 'status');
    box.className = `fixed top-20 right-4 p-4 rounded-lg shadow-lg z-50 text-white ${type === 'error' ? 'bg-red-500' : type === 'info' ? 'bg-blue-500' : 'bg-green-500'}`;
    box.textContent = message;
    document.body.append(box);
    setTimeout(() => box.remove(), 3500);
}

export const field = (label, input) => html`<label class="block text-sm font-medium text-gray-700"><span class="block mb-1">${label}</span>${input}</label>`;

// Runs a form's handler once, with its fields as an object, and reports errors in place
export function onSubmit(selector, handler) {
    $$(selector).forEach((form) => form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = form.querySelector('[type=submit], button:not([type])');
        const error = $('.error', form);
        button.disabled = true;
        if (error) error.textContent = '';
        try { await handler(Object.fromEntries(new FormData(form)), form); } catch (problem) {
            if (error) error.textContent = problem.message; else notify(problem.message, 'error');
        }
        button.disabled = false;
    }));
}
export const errorLine = html`<p class="error text-sm text-red-600" role="alert"></p>`;

const { anime } = window;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const animate = (options) => { if (anime && !still) anime({ easing: 'easeOutQuart', duration: 500, ...options }); };

export function animatePage() {
    const appear = new IntersectionObserver((entries) => entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
        appear.unobserve(target);
        if (anime && !still) animate({ targets: target, opacity: [0, 1], translateY: [30, 0], duration: 800 }); else target.classList.remove('animate-on-scroll');
    }), { threshold: 0.05 });
    $$('.animate-on-scroll').forEach((el) => appear.observe(el));
}

// Counts up to data-target, keeping its decimals
export function animateCounters() {
    $$('.counter').forEach((el) => {
        const target = Number(el.dataset.target);
        const digits = el.dataset.target.split('.')[1]?.length ?? 0;
        const state = { value: 0 };
        el.textContent = target.toFixed(digits);
        animate({ targets: state, value: target, duration: 1600, update: () => { el.textContent = state.value.toFixed(digits); } });
    });
}

const PATHS = {
    check: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
    book: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
    file: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
    close: 'M6 18L18 6M6 6l12 12'
};
const SOLID = {
    star: 'M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z',
    trend: 'M12 7a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0V8.414l-4.293 4.293a1 1 0 01-1.414 0L8 10.414l-4.293 4.293a1 1 0 01-1.414-1.414l5-5a1 1 0 011.414 0L11 10.586 14.586 7H12z',
    people: 'M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z',
    seal: 'M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z'
};
export const icon = (key, size = 'w-5 h-5') => (SOLID[key]
    ? html`<svg class="${size}" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="${SOLID[key]}"></path></svg>`
    : html`<svg class="${size}" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${PATHS[key]}"></path></svg>`);

export const activityList = (items) => (items.length ? html`${items.map((item) => html`
    <div class="flex items-center p-3 ${item.type === 'quiz' ? 'bg-blue-50' : 'bg-green-50'} rounded-lg">
        <div class="w-10 h-10 shrink-0 ${item.type === 'quiz' ? 'bg-blue-500' : 'bg-green-500'} text-white rounded-full flex items-center justify-center mr-4">${icon(item.type === 'quiz' ? 'check' : 'book')}</div>
        <div class="flex-1"><p class="font-medium text-gray-800">${item.title}</p><p class="text-sm text-gray-600">${item.note} • ${when(item.at)}</p></div>
    </div>`)}` : html`<p class="text-gray-600">Nothing yet. Your quizzes and assignments will show up here.</p>`);

export const facts = (rows) => html`${rows.map(([label, value, color = 'text-gray-800']) => html`
    <div class="flex justify-between items-center gap-4"><span class="text-gray-600">${label}</span><span class="font-semibold text-right ${color}">${value}</span></div>`)}`;

export async function enter(email, password) {
    const { token } = await post('/auth/login', { email, password });
    setToken(token);
}
export const enterDemo = (role) => enter(`${role}@demo.unimaster`, 'demo-password');
export const isDemo = async () => (await connect()).demo;

// Signs a demo visitor in, sends anyone else without a session to the login page
export async function openPage() {
    const demo = await isDemo();
    if (!signedIn()) {
        if (!demo) { location.replace('login.html'); return new Promise(() => {}); }
        await enterDemo('student');
    }
    let overview;
    try { overview = await get('/users/overview'); } catch (problem) {
        if (problem.status !== 401) throw problem;
        setToken(null);
        location.replace('login.html');
        return new Promise(() => {});
    }
    const { user } = overview;
    const other = user.role === 'student' ? 'teacher' : 'student';
    $$('[data-account]').forEach((slot) => {
        slot.innerHTML = html`<span class="text-sm font-medium text-gray-600">${user.first_name}</span>
            ${demo ? html`<button data-switch class="text-sm font-medium px-3 py-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100">Try as ${other}</button>` : ''}
            <button data-out class="text-sm font-medium px-3 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200">Sign out</button>`.html;
    });
    $$('[data-switch]').forEach((b) => { b.onclick = async () => { await enterDemo(other); location.href = 'index.html'; }; });
    $$('[data-out]').forEach((b) => { b.onclick = () => { setToken(null); location.href = 'login.html'; }; });
    $('#mobile-menu-toggle').onclick = () => $('#mobile-menu').classList.toggle('hidden');
    return { ...overview, demo };
}
