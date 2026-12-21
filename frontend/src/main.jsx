import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { HelmetProvider } from 'react-helmet-async';

import { ThemeProvider } from './context/ThemeContext.jsx';
import LanguageProvider from './context/LanguageContext.jsx';
import './index.css';
import App from './App.jsx';

localStorage.removeItem('retro');

const container = document.getElementById('root');
const isSSR = container.hasAttribute('data-server-rendered');

const app = (
    <StrictMode>
        <HelmetProvider>
            <BrowserRouter>
                <ThemeProvider>
                    <LanguageProvider>
                        <App />
                    </LanguageProvider>
                </ThemeProvider>
            </BrowserRouter>
        </HelmetProvider>
    </StrictMode>
);

if (isSSR) {
    hydrateRoot(container, app);
} else {
    createRoot(container).render(app);
}
