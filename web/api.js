// Talks to the REST API. When no API answers (GitHub Pages is static hosting),
// the same calls go to demo.js, which keeps everything in this browser.
const TOKEN = 'unimaster-token';
const store = {
    get: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
    set: (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch { /* private mode */ } }
};

export class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

let demo = null;

export async function connect() {
    try {
        const res = await fetch('api/health');
        if (res.ok && (await res.json()).status === 'OK') return { demo: false };
    } catch { /* no server: fall through to the demo */ }
    demo = (await import('./demo.js')).handle;
    return { demo: true };
}

export const signedIn = () => Boolean(store.get(TOKEN));
export const setToken = (token) => store.set(TOKEN, token);

export async function call(method, path, body) {
    if (demo) return demo(method, path, body, store.get(TOKEN));

    const file = body instanceof FormData;
    const res = await fetch(`api${path}`, {
        method,
        headers: {
            ...(body && !file && { 'Content-Type': 'application/json' }),
            ...(store.get(TOKEN) && { Authorization: `Bearer ${store.get(TOKEN)}` })
        },
        body: file ? body : body && JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new ApiError(data.details?.[0]?.msg || data.message || data.error || 'Something went wrong', res.status);
    }
    return data;
}

export const get = (path) => call('GET', path);
export const post = (path, body = {}) => call('POST', path, body);
export const put = (path, body = {}) => call('PUT', path, body);
