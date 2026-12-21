import { useMemo } from 'react';

import { LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const MapLegend = () => {
    const { t } = useLanguage();
    const data = useStore((state) => state.data);

    const lines = useMemo(() => {
        const byNumber = new Map();
        data.flat().forEach((item) => {
            if (item?.number != null && !byNumber.has(item.number)) byNumber.set(item.number, item?.hex_color);
        });
        return [...byNumber].sort((a, b) => parseInt(a[0], 10) - parseInt(b[0], 10));
    }, [data]);

    if (lines.length === 0) return null;

    return (
        <ul
            aria-label={t('nav.lines')}
            className="absolute z-[15] right-4 bottom-14 m-0 list-none grid grid-cols-4 gap-1.5 px-3 py-2.5 bg-surface rounded-[14px] shadow-pop"
        >
            {lines.map(([number, color]) => (
                <li key={number} className="flex">
                    <LineBadge number={number} color={color} size="sm" />
                </li>
            ))}
        </ul>
    );
};

export default MapLegend;
