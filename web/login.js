import { post, setToken } from './api.js';
import { $, $$, animate, enter, enterDemo, errorLine, field, fill, html, isDemo, onSubmit } from './ui.js';

const demo = await isDemo();
const home = () => { location.href = 'index.html'; };

function show(creating = false) {
    fill('#auth-card', html`
        <h2 class="text-2xl font-bold text-gray-800 font-display mb-6">${creating ? 'Create your account' : 'Sign in'}</h2>
        <form id="auth" class="space-y-4">
            ${creating ? html`<div class="grid grid-cols-2 gap-4">
                ${field('First name', html`<input class="field" name="first_name" required autocomplete="given-name">`)}
                ${field('Last name', html`<input class="field" name="last_name" required autocomplete="family-name">`)}</div>` : ''}
            ${field('Email', html`<input class="field" name="email" type="email" required autocomplete="email">`)}
            ${field('Password', html`<input class="field" name="password" type="password" required minlength="8" autocomplete="${creating ? 'new-password' : 'current-password'}">`)}
            ${errorLine}
            <button type="submit" class="quick-action w-full text-white px-8 py-3 rounded-lg font-semibold">${creating ? 'Create account' : 'Sign in'}</button>
        </form>
        <button id="swap" class="mt-4 text-blue-600 hover:text-blue-800 font-medium">${creating ? 'I already have an account' : 'Create an account'}</button>
        ${demo ? html`<div class="mt-6 pt-6 border-t"><p class="text-sm text-gray-600 mb-3">Demo: everything stays in this browser.</p>
            <div class="grid grid-cols-2 gap-3">
                <button data-as="student" class="bg-blue-100 text-blue-800 px-4 py-2 rounded-lg font-medium hover:bg-blue-200">Enter as student</button>
                <button data-as="teacher" class="bg-purple-100 text-purple-800 px-4 py-2 rounded-lg font-medium hover:bg-purple-200">Enter as teacher</button></div></div>` : ''}`);
    onSubmit('#auth', async (f) => {
        if (creating) setToken((await post('/auth/register', f)).token); else await enter(f.email, f.password);
        home();
    });
    $('#swap').onclick = () => show(!creating);
    $$('[data-as]').forEach((b) => { b.onclick = async () => { await enterDemo(b.dataset.as); home(); }; });
}

show();
animate({ targets: '#auth-card', opacity: [0, 1], translateY: [30, 0], duration: 800 });
