import { useCallback, useMemo } from 'react';

import { LineBadge } from '../../UI';
import { mapView } from '../../../utils/mapView';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const MapLegend = () => {
    const { t } = useLanguage();
    const data = useStore((state) => state.data);
    const selectedLine = useStore((state) => state.mapView.selectedLine);
    const mode = useStore((state) => state.mapView.mode);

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
        <ul
            aria-label={t('nav.lines')}
            className="absolute z-[15] right-4 bottom-14 m-0 list-none grid grid-cols-4 gap-1.5 px-3 py-2.5 bg-surface rounded-[14px] shadow-pop"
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
    );
};

export default MapLegend;
