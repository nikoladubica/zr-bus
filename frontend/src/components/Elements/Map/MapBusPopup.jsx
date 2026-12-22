import { useCallback, useEffect } from 'react';
import { Popup } from 'react-map-gl/maplibre';

import { Icon, LineBadge } from '../../UI';
import { clockLabel } from '../../../utils/departures';
import { simClock } from '../../../utils/simulation/clock';
import useLanguage from '../../../hooks/useLanguage';
import useSimClockValue from '../../../hooks/useSimClockValue';
import useStore from '../../../store/client/useStore';
import useTransit from '../../../hooks/useTransit';

const MapBusPopup = ({ simulation, popupRef }) => {
    const { t, name } = useLanguage();
    const tripId = useStore((state) => state.selectedBusId);
    const selectBus = useStore((state) => state.selectBus);
    const { stopsById, directions } = useTransit('workday');

    const trip = tripId != null ? simulation.tripById(tripId) : null;
    const nextStopIndex = useSimClockValue(
        useCallback((time) => (trip ? simulation.locate(trip, time)?.nextStop?.index ?? null : null), [simulation, trip]),
    );

    useEffect(() => {
        if (tripId == null) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') selectBus(null);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [tripId, selectBus]);

    const bus = trip ? simulation.locate(trip, simClock.time()) : null;
    if (!bus) return null;

    const nextStop = trip.stops.find((stop) => stop.index === nextStopIndex) ?? null;
    const current = nextStop ?? trip.stops[trip.stops.length - 1];
    const destinationId = directions?.destinationOf(trip.lineId, current.locationId, current.index);

    return (
        <Popup
            key={tripId}
            ref={popupRef}
            longitude={bus.lng}
            latitude={bus.lat}
            anchor="bottom"
            offset={22}
            maxWidth="none"
            closeButton={false}
            closeOnClick={false}
            focusAfterOpen={false}
            className="zr-popup"
        >
            <div className="flex items-center gap-2">
                <LineBadge number={trip.number} color={trip.color} />
                <b className="flex-1 min-w-0 truncate text-[15px] font-extrabold tracking-[-0.02em]">
                    {name(stopsById.get(destinationId)?.location)}
                </b>
                <button
                    type="button"
                    aria-label={t('popup.close')}
                    onClick={() => selectBus(null)}
                    className="flex-none grid h-7 w-7 place-items-center rounded-lg border-0 bg-surface-2 p-0 text-ink-2 cursor-pointer"
                >
                    <Icon name="x" size={15} />
                </button>
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2.5">
                <span className="min-w-0">
                    <small className="block text-[11.5px] font-semibold text-ink-3">
                        {t(nextStop ? 'sim.nextStop' : 'sim.lastStop')}
                    </small>
                    <span className="block truncate text-sm font-bold">{name(stopsById.get(current.locationId)?.location)}</span>
                </span>
                <span className="text-[15px] font-extrabold tnum">{clockLabel(current.arr)}</span>
            </div>
            <p className="mt-2 mb-0 text-[11.5px] font-medium text-ink-3">{t('home.scheduled')}</p>
        </Popup>
    );
};

export default MapBusPopup;
