import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { HelmetProvider } from 'react-helmet-async';
import { ThemeProvider } from './context/ThemeContext.jsx';
import LanguageProvider from './context/LanguageContext.jsx';
import { SSGDataProvider } from './context/SSGDataContext.jsx';
import App from './App.jsx';

export async function render(url, ssgData = null) {
    const pathname = new URL(url).pathname;

    const html = renderToString(
        <HelmetProvider>
            <SSGDataProvider data={ssgData}>
                <StaticRouter location={pathname}>
                    <ThemeProvider>
                        <LanguageProvider>
                            <App />
                        </LanguageProvider>
                    </ThemeProvider>
                </StaticRouter>
            </SSGDataProvider>
        </HelmetProvider>,
    );

    return { html };
}
