import { Link } from 'react-router';

import PageHead from '../Elements/PageHead';
import VillageList from '../Elements/Suburban/VillageList';
import { Eyebrow, Icon } from '../UI';
import useLanguage from '../../hooks/useLanguage';
import { useVillages } from '../../hooks/useSuburban';

const Suburban = () => {
    const { t } = useLanguage();
    const { villages, status, retry } = useVillages();

    return (
        <>
            <PageHead
                title="Prigradski prevoz Zrenjanin - autobusi za sela | ZR Bus"
                description="Prigradske autobuske linije iz Zrenjanina za Aradac, Ečku, Elemir, Lazarevo, Melence, Perlez, Čentu i ostala mesta: trase, stajališta i polasci."
                canonical="/prigradski"
            />
            <Eyebrow>{t('suburban.eyebrow')}</Eyebrow>
            <h1 className="m-0 mt-1 text-[26px]! leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">{t('suburban.title')}</h1>
            <p className="m-0 mt-2.5 text-[14.5px] leading-[1.55] text-ink-2">{t('suburban.intro')}</p>

            <VillageList villages={villages} status={status} onRetry={retry} />

            <Link
                to="/linije"
                className="mt-6 inline-flex items-center gap-1 text-sm font-bold text-ink-2! no-underline hover:text-ink!"
            >
                {t('lines.title')} · {t('suburban.tabCity')}
                <Icon name="chev" size={16} />
            </Link>
        </>
    );
};

export default Suburban;
