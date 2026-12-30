import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { HelmetProvider } from 'react-helmet-async';

import { ThemeProvider } from './context/ThemeContext.jsx';
import LanguageProvider from './context/LanguageContext.jsx';
import './index.css';
import App from './App.jsx';
import { startVisitCount } from './utils/visits';

localStorage.removeItem('retro');

const container = document.getElementById('root');
// Servers answer unknown addresses with the home page, and its HTML must not be hydrated as another page.
const pagePath = window.location.pathname.replace(/(.)\/+$/, '$1');
const canHydrate = container.dataset.hydratePath === pagePath && !window.location.search;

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

if (canHydrate) {
    hydrateRoot(container, app);
} else {
    createRoot(container).render(app);
}

startVisitCount();
