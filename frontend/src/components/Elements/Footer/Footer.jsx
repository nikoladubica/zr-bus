import { NavLink } from 'react-router';

import Card from '../../UI/Card';
import useLanguage from '../../../hooks/useLanguage';

const Footer = () => {
    const { t } = useLanguage();

    return (
        <Card className="flex items-center justify-between">
            <span className="text-sm dark:text-white/50 text-gray-400">
                © 2025 ZR-Bus
            </span>
            <NavLink
                to="/o-nama"
                className="text-sm dark:text-white/70 text-gray-600 hover:dark:text-white hover:text-gray-900 transition-colors"
            >
                {t('common.aboutUs')}
            </NavLink>
        </Card>
    );
};

export default Footer;
