import { AUTH_LOGIN } from '../../utils/api';

const safeLocalStorage = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const loginError = (status, reason) => {
    if (status === 401) {
        return reason === 'code'
            ? 'Pogrešan ili već iskorišćen kod. Sačekaj novi i pokušaj ponovo.'
            : 'Pogrešno korisničko ime ili lozinka.';
    }
    if (status === 429) return 'Previše pokušaja. Sačekaj 15 minuta.';
    return `Greška na serveru (${status}). Lozinka nije proverena.`;
};

const createAuthSlice = (set) => ({
    token: safeLocalStorage.getItem('auth_token') ?? null,
    isAuthenticated: !!safeLocalStorage.getItem('auth_token'),
    authLoading: false,
    authError: null,

    /** Resolves to 'ok', 'code' (the password is right, a code is needed too) or 'failed'. */
    login: async (username, password, code) => {
        set({ authLoading: true, authError: null });
        try {
            const res = await fetch(AUTH_LOGIN, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, code }),
            });
            const answer = await res.json().catch(() => ({}));
            if (!res.ok) {
                set({ authError: loginError(res.status, answer.reason), authLoading: false });
                return 'failed';
            }
            if (answer.two_factor_required) {
                set({ authLoading: false });
                return 'code';
            }
            safeLocalStorage.setItem('auth_token', answer.access_token);
            set({ token: answer.access_token, isAuthenticated: true, authLoading: false });
            return 'ok';
        } catch {
            set({ authError: 'Greška pri povezivanju sa serverom.', authLoading: false });
            return 'failed';
        }
    },

    /** After a change that signs out every other session. */
    setToken: (token) => {
        safeLocalStorage.setItem('auth_token', token);
        set({ token });
    },

    logout: () => {
        safeLocalStorage.removeItem('auth_token');
        set({ token: null, isAuthenticated: false, authError: null });
    },
});

export default createAuthSlice;
