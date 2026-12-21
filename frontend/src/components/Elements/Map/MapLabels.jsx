import { Marker } from 'react-map-gl/maplibre';

import { LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const pill =
    'py-[3px] px-2 rounded-lg bg-surface/90 text-ink text-[12.5px] font-extrabold tracking-[-0.01em] whitespace-nowrap shadow-pop-sm';

const MapLabels = ({ hubs, terminals, tooltip, colors }) => {
    const { t, name } = useLanguage();

    return (
        <>
            {hubs.map((stop) => (
                <Marker
                    key={`hub-${stop.id}`}
                    longitude={Number(stop.location.lng)}
                    latitude={Number(stop.location.lat)}
                    anchor="left"
                    offset={[10, 0]}
                    style={{ pointerEvents: 'none' }}
                >
                    <div className={pill}>
                        {name(stop.location)}
                        <small className="ml-1 font-semibold text-ink-3">{t('map.lineCount', { n: stop.numbers.length })}</small>
                    </div>
                </Marker>
            ))}

            {terminals.map((stop) => (
                <Marker
                    key={`terminus-${stop.id}`}
                    longitude={Number(stop.location.lng)}
                    latitude={Number(stop.location.lat)}
                    anchor="left"
                    offset={[10, 0]}
                    style={{ pointerEvents: 'none' }}
                >
                    <div className={pill}>{name(stop.location)}</div>
                </Marker>
            ))}

            {tooltip && (
                <Marker
                    longitude={Number(tooltip.location.lng)}
                    latitude={Number(tooltip.location.lat)}
                    anchor="bottom"
                    offset={[0, -12]}
                    style={{ pointerEvents: 'none', zIndex: 6 }}
                >
                    <div className="flex items-center gap-1.5 py-[5px] px-[9px] rounded-[9px] bg-ink text-surface text-[12.5px] font-bold whitespace-nowrap">
                        {name(tooltip.location)}
                        <span className="flex gap-[3px]">
                            {tooltip.numbers.map((number) => (
                                <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                            ))}
                        </span>
                    </div>
                </Marker>
            )}
        </>
    );
};

export default MapLabels;
