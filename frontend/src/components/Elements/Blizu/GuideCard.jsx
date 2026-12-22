import { Link } from 'react-router';

import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const GuideCard = () => {
    const { t } = useLanguage();

    return (
        <Link
            to="/vodic"
            className="mt-[22px] flex items-center gap-3 rounded-card bg-accent-soft px-3.5 py-3 text-ink! font-bold! no-underline"
        >
            <Icon name="book" size={22} className="text-accent" />
            <span className="flex-1 text-[14.5px]">{t('home.guideTitle')}</span>
            <span className="inline-flex items-center gap-0.5 text-sm text-accent!">
                {t('home.guideLink')}
                <Icon name="chev" size={16} />
            </span>
        </Link>
    );
};

export default GuideCard;
