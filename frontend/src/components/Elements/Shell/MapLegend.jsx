import { useCallback, useMemo } from 'react';

import { Icon, LineBadge } from '../../UI';
import { mapView } from '../../../utils/mapView';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const LayerToggle = ({ shown, label, title, onToggle, className = '' }) => (
    <button
        type="button"
        aria-pressed={shown}
        aria-label={title}
        title={title}
        onClick={onToggle}
        className={`${className} h-8 px-2 flex items-center justify-center gap-1.5 rounded-[9px] border-0 text-[12px] font-bold whitespace-nowrap cursor-pointer ${
            shown ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-ink-3'
        }`}
    >
        <Icon name={shown ? 'eye' : 'eyeOff'} size={15} />
        {label}
    </button>
);

const MapLegend = () => {
    const { t } = useLanguage();
    const data = useStore((state) => state.data);
    const selectedLine = useStore((state) => state.mapView.selectedLine);
    const mode = useStore((state) => state.mapView.mode);

    const linesMuted = useStore((state) => state.linesMuted);
    const toggleLinesMuted = useStore((state) => state.toggleLinesMuted);
    const stopLabelsHidden = useStore((state) => state.stopLabelsHidden);
    const busesShown = useStore((state) => state.busesShown);
    const toggleBuses = useStore((state) => state.toggleBuses);
    const toggleStopLabels = useStore((state) => state.toggleStopLabels);

    const lines = useMemo(() => {
        const byNumber = new Map();
        data.flat().forEach((item) => {
            if (item?.number != null && !byNumber.has(item.number)) byNumber.set(item.number, item?.hex_color);
        });
        return [...byNumber].sort((a, b) => parseInt(a[0], 10) - parseInt(b[0], 10));
    }, [data]);

    const hover = useCallback((number) => mapView.set({ highlightLine: number }), []);
    const toggle = useCallback((number) => {
        const active = mapView.get().mode === 'line' && mapView.get().selectedLine === number;
        mapView.set(active
            ? { mode: 'network', selectedLine: null, highlightLine: null }
            : { mode: 'line', selectedLine: number, highlightLine: null });
    }, []);

    if (lines.length === 0) return null;

    return (
        <div className="absolute z-[15] right-4 bottom-14 px-3 py-2.5 bg-surface rounded-[14px] shadow-pop">
            <ul
                aria-label={t('nav.lines')}
                className="m-0 p-0 list-none grid grid-cols-4 gap-1.5 justify-items-center"
            >
                {lines.map(([number, color]) => (
                    <li key={number} className="flex">
                        <button
                            type="button"
                            aria-pressed={mode === 'line' && selectedLine === String(number)}
                            aria-label={`${t('map.line')} ${number}`}
                            onMouseEnter={() => hover(String(number))}
                            onMouseLeave={() => hover(null)}
                            onFocus={() => hover(String(number))}
                            onBlur={() => hover(null)}
                            onClick={() => toggle(String(number))}
                            className={`p-0 border-0 bg-transparent cursor-pointer rounded-[6px] ${
                                mode === 'line' && selectedLine === String(number) ? 'outline-2 outline-ink outline-offset-2' : ''
                            }`}
                        >
                            <LineBadge number={number} color={color} size="sm" />
                        </button>
                    </li>
                ))}
            </ul>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <LayerToggle
                    shown={busesShown}
                    label={t('legend.buses')}
                    title={t('legend.busesTitle')}
                    onToggle={toggleBuses}
                    className="col-span-2"
                />
                <LayerToggle
                    shown={!linesMuted}
                    label={t('legend.lines')}
                    title={t('legend.linesTitle')}
                    onToggle={toggleLinesMuted}
                />
                <LayerToggle
                    shown={!stopLabelsHidden}
                    label={t('legend.labels')}
                    title={t('legend.labelsTitle')}
                    onToggle={toggleStopLabels}
                />
            </div>
        </div>
    );
};

export default MapLegend;
