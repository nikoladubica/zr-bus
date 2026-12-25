import { Icon } from '../../UI';
import useHydrated from '../../../hooks/useHydrated';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const action = 'h-7 py-0 px-2.5 rounded-full border-0 text-[12.5px] font-extrabold whitespace-nowrap cursor-pointer';

/** Says that the location on the map is not the real one, or why there is none, and offers a demo one. */
const LocationPill = ({ demoOnly = false }) => {
    const { t } = useLanguage();
    const hydrated = useHydrated();
    const isDemo = useStore((state) => state.demoLocation !== null);
    const outside = useStore((state) => state.locationOutside);
    const geoError = useStore((state) => state.geoError);
    const picking = useStore((state) => state.demoPicking);
    const startDemoPicking = useStore((state) => state.startDemoPicking);
    const clearDemoLocation = useStore((state) => state.clearDemoLocation);

    const problem = outside ? 'demo.outside' : geoError;
    if (!hydrated || picking || !(isDemo || (problem && !demoOnly))) return null;

    return (
        <div
            role="status"
            className={`pointer-events-auto flex items-center gap-1.5 py-1.5 pl-3 pr-1.5 rounded-full shadow-pop text-[13px] font-bold whitespace-nowrap ${
                isDemo ? 'bg-notice text-notice-ink' : 'bg-surface text-ink-2'
            }`}
        >
            <Icon name="pin" size={16} className="flex-none" />
            {t(isDemo ? 'demo.label' : problem)}
            <button
                type="button"
                onClick={startDemoPicking}
                className={`${action} ml-1 ${isDemo ? 'bg-notice-ink/10 text-notice-ink' : 'bg-accent-soft text-accent'}`}
            >
                {t(isDemo ? 'demo.change' : 'demo.set')}
            </button>
            {isDemo && (
                <button
                    type="button"
                    aria-label={t('demo.remove')}
                    title={t('demo.remove')}
                    onClick={clearDemoLocation}
                    className="grid h-7 w-7 p-0 place-items-center rounded-full border-0 bg-transparent text-notice-ink cursor-pointer"
                >
                    <Icon name="x" size={15} />
                </button>
            )}
        </div>
    );
};

export default LocationPill;
