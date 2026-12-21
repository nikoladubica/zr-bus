import { useEffect, useMemo } from 'react';

import Card from '../UI/Card';
import Header from '../Elements/Header/Header';
import Footer from '../Elements/Footer/Footer';
import PageHead from '../Elements/PageHead';
import useLanguage from '../../hooks/useLanguage';
import { useTheme } from '../../context/ThemeContext.jsx';
import useStore from '../../store/client/useStore';

const About = () => {
    const { t, name } = useLanguage();
    const { theme } = useTheme();
    const data = useStore((state) => state.data);
    const fetchLines = useStore((state) => state.fetchLines);

    useEffect(() => {
        if (data.length === 0) fetchLines();
    }, []);

    const lines = useMemo(
        () =>
            data
                .flatMap((group) => group)
                .filter(
                    (line, index, arr) =>
                        arr.findIndex((l) => l?.line_id === line?.line_id) === index,
                ),
        [data],
    );

    return (
        <>
        <PageHead
            title="O nama — ZR Bus, gradski prevoz Zrenjanin (NetBus)"
            description="O projektu ZR Bus — gradski autobuski prevoz u Zrenjaninu, prevoznik NetBus."
            canonical="/o-nama"
        />
        <div
            className={`h-screen w-screen overflow-y-auto flex flex-col gap-0 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}
            style={{
                background: theme === 'dark'
                    ? 'linear-gradient(135deg, oklch(27.8% 0.033 256.848) 0%, oklch(22% 0.04 260) 50%, oklch(18% 0.05 270) 100%)'
                    : 'linear-gradient(135deg, oklch(96% 0.01 256) 0%, oklch(93% 0.015 260) 50%, oklch(90% 0.02 270) 100%)',
            }}
        >
            <div className="p-4">
                <Header />
            </div>
            <div className="flex-1 p-8 flex flex-col gap-6">
                <Card>
                    <h2 className="text-lg font-semibold dark:text-white text-gray-900 mb-2">
                        {t('about.heading')}
                    </h2>
                    <p className="text-sm dark:text-white/70 text-gray-600">
                        {t('about.body')}
                    </p>
                </Card>

                <Card>
                    <h2 className="text-lg font-semibold dark:text-white text-gray-900 mb-2">
                        {t('search.lines')}
                    </h2>
                    <div className="flex flex-wrap gap-2">
                        {lines.map((line) => (
                            <div
                                key={line?.line_id}
                                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm dark:bg-white/10 bg-black/5 dark:border-white/10 border-black/10 border"
                            >
                                <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: line?.hex_color }}
                                />
                                <span className="dark:text-white text-gray-900 font-medium">
                                    {line?.number}
                                </span>
                                <span className="dark:text-white/70 text-gray-600">
                                    {name(line)}
                                </span>
                            </div>
                        ))}
                    </div>
                </Card>

                <Card>
                    <h2 className="text-lg font-semibold dark:text-white text-gray-900 mb-2">
                        {t('about.sources')}
                    </h2>
                    <p className="text-sm dark:text-white/70 text-gray-600">
                        {t('about.sourcesBody')}
                    </p>
                </Card>
            </div>
            <Footer />
        </div>
        </>
    );
};

export default About;
