import { useParams } from 'react-router';

import LineDetail from '../Elements/Lines/LineDetail';
import LinesList from '../Elements/Lines/LinesList';
import PageHead from '../Elements/PageHead';

const Lines = () => {
    const { broj } = useParams();
    const number = broj?.toLowerCase();
    const label = broj?.toUpperCase();

    return (
        <>
            <PageHead
                title={broj ? `Linija ${label} · Zrenjanin gradski prevoz` : 'Linije - ZR Bus, gradski prevoz Zrenjanin'}
                description={
                    broj
                        ? `Linija ${label} u Zrenjaninu: stanice po redosledu, presedanja, prvi i poslednji polazak i učestalost.`
                        : 'Sve gradske autobuske linije u Zrenjaninu: trase, stanice i polasci.'
                }
                canonical={broj ? `/linije/${number}` : '/linije'}
            />
            {broj ? <LineDetail key={number} number={number} /> : <LinesList />}
        </>
    );
};

export default Lines;
