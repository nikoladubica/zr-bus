import { useParams } from 'react-router';

import PageHead from '../Elements/PageHead';
import PlaceholderPage from '../Elements/Shell/PlaceholderPage';
import useLanguage from '../../hooks/useLanguage';

const Lines = () => {
    const { t } = useLanguage();
    const { broj } = useParams();

    return (
        <>
            <PageHead
                title="Linije — ZR Bus, gradski prevoz Zrenjanin"
                description="Sve gradske autobuske linije u Zrenjaninu: trase, stanice i polasci."
                canonical={broj ? `/linije/${broj}` : '/linije'}
            />
            <PlaceholderPage title={t('nav.lines')} />
        </>
    );
};

export default Lines;
