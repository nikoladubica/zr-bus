import PageHead from '../Elements/PageHead';
import BlizuHome from '../Elements/Blizu/BlizuHome';
import HomeSheetContent from '../Elements/HomeSheetContent';
import useLanguage from '../../hooks/useLanguage';
import useMediaQuery from '../../hooks/useMediaQuery';

const HOME_JSON_LD = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
        {
            '@type': 'Question',
            name: 'Koje su gradske autobuske linije u Zrenjaninu?',
            acceptedAnswer: {
                '@type': 'Answer',
                text: 'Zrenjanin ima više gradskih autobuskih linija kojima upravlja prevoznik NetBus. Sve linije, stanice i redove vožnje možete pregledati na ZR Bus mapi.',
            },
        },
        {
            '@type': 'Question',
            name: 'Gde je najbliža autobuska stanica?',
            acceptedAnswer: {
                '@type': 'Answer',
                text: 'Na ZR Bus mapi možete koristiti dugme "Lociraj me" da pronađete autobusku stanicu najbližu vašoj trenutnoj lokaciji.',
            },
        },
        {
            '@type': 'Question',
            name: 'Ko je prevoznik gradskog prevoza u Zrenjaninu (NetBus)?',
            acceptedAnswer: {
                '@type': 'Answer',
                text: 'Gradski prevoz u Zrenjaninu obavlja prevoznik NetBus. ZR Bus je neformalna aplikacija koja prikazuje podatke o linijama, stanicama i redovima vožnje.',
            },
        },
    ],
};

const Home = () => {
    const { t } = useLanguage();
    const isDesktop = useMediaQuery('(min-width: 1024px)');

    return (
        <>
            <PageHead
                title="ZR Bus — Gradski prevoz Zrenjanin: linije, stanice, red vožnje"
                description="Gradski prevoz u Zrenjaninu: interaktivna mapa autobuskih linija, najbliža stanica i red vožnje."
                canonical="/"
                jsonLd={HOME_JSON_LD}
            />
            <h1 className="sr-only">ZR Bus — {t('home.title')}</h1>
            {isDesktop ? <HomeSheetContent /> : <BlizuHome />}
        </>
    );
};

export default Home;
