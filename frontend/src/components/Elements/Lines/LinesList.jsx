import { useCallback, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';

import StopDetailView from '../StopDetailView';
import VillageList from '../Suburban/VillageList';
import { Eyebrow, Icon, LineBadge, SegmentedControl } from '../../UI';
import { mapView } from '../../../utils/mapView';
import useLanguage from '../../../hooks/useLanguage';
import useLineSummaries from '../../../hooks/useLineSummaries';
import useMediaQuery from '../../../hooks/useMediaQuery';
import { useVillages } from '../../../hooks/useSuburban';
import useStore from '../../../store/client/useStore';

const INTERCITY = [
    { to: '/autobus/novi-sad-zrenjanin', label: 'Novi Sad → Zrenjanin' },
    { to: '/autobus/zrenjanin-novi-sad', label: 'Zrenjanin → Novi Sad' },
    { to: '/autobus/beograd-zrenjanin', label: 'Beograd → Zrenjanin' },
    { to: '/autobus/kikinda-zrenjanin', label: 'Kikinda → Zrenjanin' },
];

const CityTab = () => {
    const { t, name } = useLanguage();
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const summaries = useLineSummaries();
    const highlightLine = useStore((state) => state.mapView.highlightLine);

    const hoverLine = useCallback((number) => mapView.set({ highlightLine: number }), []);

    return (
        <>
            <p className="m-0 mt-4 text-[14.5px] leading-[1.55] text-ink-2">
                {isDesktop ? t('lines.introDesktop') : t('lines.introMobile')}
            </p>

            <ul className="m-0 mt-4 list-none p-0">
                {summaries.map((line) => (
                    <li key={line.number}>
                        <Link
                            to={`/linije/${line.number.toLowerCase()}`}
                            onMouseEnter={() => hoverLine(line.number)}
                            onMouseLeave={() => hoverLine(null)}
                            onFocus={() => hoverLine(line.number)}
                            onBlur={() => hoverLine(null)}
                            className={`-mx-2.5 grid w-[calc(100%+20px)] grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl px-2.5 py-[9px] text-ink! no-underline hover:bg-surface-2 ${
                                highlightLine === line.number ? 'bg-surface-2' : ''
                            }`}
                        >
                            <LineBadge number={line.number} color={line.color} />
                            <span className="min-w-0 text-sm font-bold leading-[1.3]">
                                {line.from && line.to ? (
                                    <span className="block truncate">
                                        {name(line.from)} {line.loop ? '↻' : '↔'} {name(line.to)}
                                    </span>
                                ) : (
                                    <span className="block">{t('map.line')} {line.number}</span>
                                )}
                                <small className="block text-xs font-semibold text-ink-3 tnum">
                                    {t('explore.lineMeta', { n: line.stopCount })}
                                    {' · '}
                                    {line.loop ? t('lines.loop') : line.twoWay ? t('lines.twoWay') : t('lines.oneWay')}
                                    {line.headway ? ` · ${t('explore.headway', { n: line.headway })}` : ''}
                                </small>
                            </span>
                            <Icon name="chev" size={18} className="text-ink-3" />
                        </Link>
                    </li>
                ))}
            </ul>

            <section className="mt-6">
                <h2 className="m-0 mb-2 text-base font-extrabold tracking-[-0.01em] text-ink">{t('lines.intercity')}</h2>
                <ul className="m-0 list-none p-0">
                    {INTERCITY.map((item) => (
                        <li key={item.to}>
                            <Link
                                to={item.to}
                                className="-mx-2.5 flex w-[calc(100%+20px)] items-center justify-between rounded-xl px-2.5 py-[9px] text-sm font-bold text-ink! no-underline hover:bg-surface-2"
                            >
                                {item.label}
                                <Icon name="chev" size={18} className="text-ink-3" />
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
};

const SuburbanTab = () => {
    const { t } = useLanguage();
    const { villages, status, retry } = useVillages();

    return (
        <>
            <p className="m-0 mt-4 text-[14.5px] leading-[1.55] text-ink-2">{t('suburban.intro')}</p>
            <VillageList villages={villages} status={status} onRetry={retry} />
        </>
    );
};

const LinesList = () => {
    const { t } = useLanguage();
    const [searchParams, setSearchParams] = useSearchParams();
    const kind = searchParams.get('vrsta') === 'prigradske' ? 'suburban' : 'city';
    const selectedStopId = useStore((state) => state.selectedStopId);
    const closeStop = useStore((state) => state.clearSelectedStop);

    useEffect(() => {
        mapView.set({ mode: 'network', selectedLine: null, selectedDirection: 'A', journey: null, walkTo: null });
        return () => {
            mapView.set({ highlightLine: null });
            closeStop();
        };
    }, [closeStop]);

    const setKind = (value) => {
        mapView.set({ highlightLine: null });
        setSearchParams(value === 'suburban' ? { vrsta: 'prigradske' } : {}, { replace: true });
    };

    if (selectedStopId != null) return <StopDetailView />;

    return (
        <div className="px-[22px] pt-[22px] pb-7">
            <Eyebrow>{t('lines.eyebrow')}</Eyebrow>
            <h1 className="mt-2 mb-3 text-[26px]! leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">{t('lines.title')}</h1>
            <SegmentedControl
                value={kind}
                onChange={setKind}
                options={[
                    { value: 'city', label: t('suburban.tabCity') },
                    { value: 'suburban', label: t('suburban.tabSuburban') },
                ]}
            />
            {kind === 'suburban' ? <SuburbanTab /> : <CityTab />}
        </div>
    );
};

export default LinesList;
