import PageHead from '../Elements/PageHead';
import PlaceholderPage from '../Elements/Shell/PlaceholderPage';
import useLanguage from '../../hooks/useLanguage';

const Planner = () => {
    const { t } = useLanguage();

    return (
        <>
            <PageHead
                title="Planer vožnje — ZR Bus, gradski prevoz Zrenjanin"
                description="Isplanirajte vožnju gradskim prevozom u Zrenjaninu od tačke A do tačke B."
                canonical="/planer"
            />
            <PlaceholderPage title={t('nav.planner')} />
        </>
    );
};

export default Planner;
