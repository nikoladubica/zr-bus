import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {}, setTheme: () => {} });

const readStored = () => {
    if (typeof localStorage === 'undefined') return null;
    const v = localStorage.getItem('theme');
    return v === 'light' || v === 'dark' ? v : null;
};

const systemTheme = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';

export const ThemeProvider = ({ children }) => {
    const [choice, setChoice] = useState(readStored);
    const [system, setSystem] = useState(systemTheme);
    const theme = choice || system;

    useEffect(() => {
        const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
        if (!mq) return undefined;
        const onChange = () => setSystem(mq.matches ? 'dark' : 'light');
        onChange();
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
    }, [theme]);

    const setTheme = useCallback((next) => {
        localStorage.setItem('theme', next);
        setChoice(next);
    }, []);

    const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme]);

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => useContext(ThemeContext);

export default ThemeContext;
