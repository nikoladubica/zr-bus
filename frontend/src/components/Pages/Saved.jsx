import PageHead from '../Elements/PageHead';
import PlaceholderPage from '../Elements/Shell/PlaceholderPage';
import MoreSettings from '../Elements/Shell/MoreSettings';
import useLanguage from '../../hooks/useLanguage';

const Saved = () => {
    const { t } = useLanguage();

    return (
        <>
            <PageHead
                title="Sačuvano — ZR Bus, gradski prevoz Zrenjanin"
                description="Sačuvane stanice i mesta za brz pristup polascima u Zrenjaninu."
                canonical="/sacuvano"
            />
            <>
                <PlaceholderPage title={t('nav.saved')} />
                <div className="px-5 pb-8">
                    <MoreSettings />
                </div>
            </>
        </>
    );
};

export default Saved;
