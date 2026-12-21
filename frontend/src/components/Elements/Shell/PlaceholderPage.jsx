import useLanguage from '../../../hooks/useLanguage';

const PlaceholderPage = ({ title }) => {
    const { t } = useLanguage();

    return (
        <div className="p-5 pb-8">
            <h1 className="text-[22px]! leading-tight font-extrabold tracking-tight text-ink">{title}</h1>
            <p className="mt-2 text-sm text-ink-2">{t('placeholder.soon')}</p>
        </div>
    );
};

export default PlaceholderPage;
