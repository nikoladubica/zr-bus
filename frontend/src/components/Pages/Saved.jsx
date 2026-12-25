import PageHead from '../Elements/PageHead';
import SavedPlaces from '../Elements/Saved/SavedPlaces';
import SavedStops from '../Elements/Saved/SavedStops';
import MoreSettings from '../Elements/Shell/MoreSettings';
import { Icon } from '../UI';
import useLanguage from '../../hooks/useLanguage';

const Saved = () => {
    const { t } = useLanguage();

    return (
        <>
            <PageHead
                title="Sačuvano - ZR Bus, gradski prevoz Zrenjanin"
                description="Sačuvane stanice i mesta za brz pristup polascima u Zrenjaninu."
                canonical="/sacuvano"
                noindex
            />
            <div className="px-4 pt-0.5 pb-8">
                <h1 className="m-0 text-[27px]! leading-[1.1] font-extrabold tracking-[-0.025em] text-ink">{t('nav.saved')}</h1>
                <p className="mt-1.5 mb-0 flex items-center gap-1.5 text-[13px] font-semibold text-ink-3">
                    <Icon name="lock" size={14} />
                    {t('saved.privacy')}
                </p>
                <SavedPlaces />
                <SavedStops />
                <MoreSettings />
            </div>
        </>
    );
};

export default Saved;
