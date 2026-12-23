import { Marker } from 'react-map-gl/maplibre';

import { LineBadge } from '../../UI';
import { dayTypeOf, minuteOfDay, whenText } from '../../../utils/departures';
import useLanguage from '../../../hooks/useLanguage';
import useLineSummaries from '../../../hooks/useLineSummaries';
import useNow from '../../../hooks/useNow';
import useTransit from '../../../hooks/useTransit';

const tip =
    'flex items-center gap-1.5 py-[5px] px-[9px] rounded-[9px] bg-ink text-surface text-[12.5px] font-bold whitespace-nowrap';

const MapHoverTips = ({ stop, line, colors }) => {
    const { t, name } = useLanguage();
    const now = useNow();
    const { ready, departuresAt } = useTransit(dayTypeOf(now));
    const summaries = useLineSummaries();

    const next = stop && ready ? departuresAt(stop.id, minuteOfDay(now))[0] : null;
    const summary = line ? summaries.find((item) => item.number === line.number) : null;

    return (
        <>
            {stop && (
                <Marker
                    longitude={Number(stop.location.lng)}
                    latitude={Number(stop.location.lat)}
                    anchor="bottom"
                    offset={[0, -12]}
                    style={{ pointerEvents: 'none', zIndex: 6 }}
                >
                    <div className={tip}>
                        {name(stop.location)}
                        <span className="flex gap-[3px]">
                            {stop.numbers.map((number) => (
                                <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                            ))}
                        </span>
                        {next && (
                            <span className="flex items-center gap-1 pl-1.5 border-l border-surface/30 tnum">
                                <LineBadge number={next.number} color={next.color} size="sm" />
                                {whenText(next.until, next.mins, t)}
                            </span>
                        )}
                    </div>
                </Marker>
            )}

            {line && (
                <Marker
                    longitude={line.lng}
                    latitude={line.lat}
                    anchor="bottom"
                    offset={[0, -10]}
                    style={{ pointerEvents: 'none', zIndex: 6 }}
                >
                    <div className={tip}>
                        <LineBadge number={line.number} color={colors[line.number]} size="sm" />
                        {summary?.from && summary?.to && (
                            <span>{name(summary.from)} ↔ {name(summary.to)}</span>
                        )}
                    </div>
                </Marker>
            )}
        </>
    );
};

export default MapHoverTips;
