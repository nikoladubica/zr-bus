import KreniView from '../Elements/Kreni/KreniView';
import PageHead from '../Elements/PageHead';
import useMediaQuery from '../../hooks/useMediaQuery';

const Kreni = () => {
    const isDesktop = useMediaQuery('(min-width: 1024px)');

    return (
        <>
            <PageHead title="Kreni - ZR Bus, gradski prevoz Zrenjanin" description="Pratite hod do stanice uživo." canonical="/kreni" noindex />
            <KreniView isDesktop={isDesktop} />
        </>
    );
};

export default Kreni;
