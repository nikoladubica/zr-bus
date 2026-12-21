import PageHead from '../Elements/PageHead';
import PlaceholderPage from '../Elements/Shell/PlaceholderPage';
import useLanguage from '../../hooks/useLanguage';

const Guide = () => {
    const { t } = useLanguage();

    return (
        <>
            <PageHead
                title="Vodič — ZR Bus, gradski prevoz Zrenjanin"
                description="Vodič za nove putnike: kako se koristi gradski prevoz u Zrenjaninu."
                canonical="/vodic"
            />
            <PlaceholderPage title={t('nav.guide')} />
        </>
    );
};

export default Guide;
