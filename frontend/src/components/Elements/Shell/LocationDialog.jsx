import { useEffect, useRef } from 'react';

import { Icon } from '../../UI';
import { CITY_CENTER } from '../../../utils/cityArea';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const button = 'w-full h-12 py-0 flex items-center justify-center gap-2 rounded-control border-0 text-[15px] font-extrabold cursor-pointer';

/** Offers a demo location to visitors whose own position is too far from Zrenjanin to be of use. */
const LocationDialog = () => {
    const { t } = useLanguage();
    const open = useStore((state) => state.locationPrompt);
    const close = useStore((state) => state.closeLocationPrompt);
    const startDemoPicking = useStore((state) => state.startDemoPicking);
    const setDemoLocation = useStore((state) => state.setDemoLocation);
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (open && dialog && !dialog.open) dialog.showModal();
    }, [open]);

    if (!open) return null;

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="location-dialog-title"
            aria-describedby="location-dialog-body"
            onClose={close}
            onClick={(event) => event.target === event.currentTarget && close()}
            className="m-auto w-[calc(100%-32px)] max-w-[400px] p-0 border-0 rounded-panel bg-surface text-ink text-left shadow-pop backdrop:bg-[#0a0f1c]/55"
        >
            <div className="p-[22px]">
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-notice text-notice-ink">
                    <Icon name="pin" size={24} />
                </span>
                <h2 id="location-dialog-title" className="mt-3.5 mb-0 text-[22px] leading-tight font-extrabold tracking-[-0.025em]">
                    {t('demo.title')}
                </h2>
                <p id="location-dialog-body" className="mt-2 mb-0 text-[15px] leading-[1.5] text-ink-2">
                    {t('demo.body')}
                </p>
                <div className="mt-5 flex flex-col gap-2">
                    <button type="button" autoFocus onClick={startDemoPicking} className={`${button} bg-accent text-accent-ink`}>
                        <Icon name="pin" size={18} />
                        {t('demo.pickOnMap')}
                    </button>
                    <button
                        type="button"
                        onClick={() => setDemoLocation(CITY_CENTER.lat, CITY_CENTER.lng)}
                        className={`${button} bg-surface-2 text-ink`}
                    >
                        <Icon name="city" size={18} />
                        {t('demo.useCenter')}
                    </button>
                    <button type="button" onClick={close} className={`${button} bg-transparent text-ink-2`}>
                        {t('demo.justLook')}
                    </button>
                </div>
            </div>
        </dialog>
    );
};

export default LocationDialog;
