import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';

import PageHead from '../Elements/PageHead';
import { Eyebrow, LineBadge } from '../UI';
import useLanguage from '../../hooks/useLanguage';
import useStore from '../../store/client/useStore';

const byNumber = (a, b) => parseInt(a.number, 10) - parseInt(b.number, 10) || String(a.number).localeCompare(String(b.number));

const About = () => {
    const { t } = useLanguage();
    const data = useStore((state) => state.data);
    const fetchLines = useStore((state) => state.fetchLines);

    useEffect(() => {
        if (data.length === 0) fetchLines();
    }, []);

    const lines = useMemo(() => {
        const seen = new Map();
        data.flat().forEach((line) => {
            if (line?.number != null && !seen.has(String(line.number))) seen.set(String(line.number), line);
        });
        return [...seen.values()].sort(byNumber);
    }, [data]);

    return (
        <>
            <PageHead
                title="O nama - ZR Bus, gradski prevoz Zrenjanin (NetBus)"
                description="O projektu ZR Bus - gradski autobuski prevoz u Zrenjaninu, prevoznik NetBus."
                canonical="/o-nama"
            />
            <Eyebrow>{t('about.eyebrow')}</Eyebrow>
            <h1 className="m-0 mt-1 text-[28px]! leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">
                {t('about.heading')}
            </h1>
            <p className="m-0 mt-3 text-base leading-[1.55] text-ink-2">{t('about.body')}</p>

            {lines.length > 0 && (
                <section className="mt-8">
                    <h2 className="m-0 mb-3 text-base font-extrabold tracking-[-0.01em] text-ink">{t('about.lines')}</h2>
                    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                        {lines.map((line) => (
                            <li key={line.number}>
                                <Link
                                    to={`/linije/${String(line.number).toLowerCase()}`}
                                    aria-label={`${t('map.line')} ${line.number}`}
                                    className="inline-flex"
                                >
                                    <LineBadge number={line.number} color={line.hex_color} />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section className="mt-8 rounded-card bg-surface-2 px-[18px] py-4">
                <h2 className="m-0 mb-1.5 text-base font-extrabold tracking-[-0.01em] text-ink">{t('about.sources')}</h2>
                <p className="m-0 text-sm leading-[1.55] text-ink-2">{t('about.sourcesBody')}</p>
                <p className="mt-2 mb-0 text-sm leading-[1.55] text-ink-2">{t('about.sourcesMaps')}</p>
                <p className="m-0 mt-2 text-sm leading-[1.55] text-ink-3">{t('about.weekend')}</p>
            </section>

            <section className="mt-3 rounded-card bg-surface-2 px-[18px] py-4">
                <h2 className="m-0 mb-1.5 text-base font-extrabold tracking-[-0.01em] text-ink">{t('about.privacy')}</h2>
                <p className="m-0 text-sm leading-[1.55] text-ink-2">{t('about.privacyBody')}</p>
                <p className="mt-2 mb-0 text-sm leading-[1.55] text-ink-2">{t('about.privacyDevice')}</p>
            </section>
        </>
    );
};

export default About;
