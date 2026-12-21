import { useCallback } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import { Icon } from '../../UI';
import { position } from '../../../utils/enums';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const stackButton =
    'w-11 h-[42px] p-0 grid place-items-center rounded-none border-0 bg-transparent text-ink cursor-pointer';

const DesktopMapControls = () => {
    const { current: mapRef } = useMap();
    const { t } = useLanguage();
    const is3d = useStore((state) => state.mapIs3d);
    const setMapIs3d = useStore((state) => state.setMapIs3d);
    const getCurrentLocationWithRecenter = useStore((state) => state.getCurrentLocationWithRecenter);

    const zoomIn = useCallback(() => mapRef?.getMap().zoomIn(), [mapRef]);
    const zoomOut = useCallback(() => mapRef?.getMap().zoomOut(), [mapRef]);
    const fit = useCallback(() => {
        mapRef?.getMap().flyTo({
            center: [position.lng, position.lat],
            zoom: 13,
            bearing: 0,
            padding: useStore.getState().mapInsets,
            essential: true,
        });
    }, [mapRef]);

    const segment = (active) =>
        `h-9 px-3.5 flex items-center gap-1.5 rounded-[10px] border-0 text-[13.5px] font-extrabold cursor-pointer ${
            active ? 'bg-ink text-surface' : 'bg-transparent text-ink-2'
        }`;

    return (
        <div className="absolute z-[15] right-4 top-[84px] flex flex-col items-end gap-2.5">
            <div role="group" aria-label={t('shell.viewMode')} className="flex gap-0.5 p-1 bg-surface rounded-[14px] shadow-pop">
                <button type="button" aria-pressed={!is3d} onClick={() => setMapIs3d(false)} className={segment(!is3d)}>
                    2D
                </button>
                <button type="button" aria-pressed={is3d} onClick={() => setMapIs3d(true)} className={segment(is3d)}>
                    <Icon name="cube" size={16} />
                    3D
                </button>
            </div>

            <div className="flex flex-col overflow-hidden bg-surface rounded-[14px] shadow-pop">
                <button type="button" aria-label={t('shell.zoomIn')} onClick={zoomIn} className={stackButton}>
                    <Icon name="plus" />
                </button>
                <button
                    type="button"
                    aria-label={t('shell.zoomOut')}
                    onClick={zoomOut}
                    className={`${stackButton} border-t! border-hair!`}
                >
                    <Icon name="minus" />
                </button>
            </div>

            <div className="flex flex-col overflow-hidden bg-surface rounded-[14px] shadow-pop">
                <button type="button" aria-label={t('shell.fit')} title={t('shell.fit')} onClick={fit} className={stackButton}>
                    <Icon name="fit" />
                </button>
                <button
                    type="button"
                    aria-label={t('header.locate')}
                    title={t('header.locate')}
                    onClick={getCurrentLocationWithRecenter}
                    className={`${stackButton} border-t! border-hair!`}
                >
                    <Icon name="locate" />
                </button>
            </div>
        </div>
    );
};

export default DesktopMapControls;
