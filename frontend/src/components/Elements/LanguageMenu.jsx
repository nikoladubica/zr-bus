import { useCallback, useEffect, useRef, useState } from 'react';

import Icon from '../UI/Icon';
import useLanguage from '../../hooks/useLanguage';

const OPTIONS = [
    { value: 'lat', code: 'LAT', label: 'Srpski · latinica' },
    { value: 'cyr', code: 'ЋИР', label: 'Српски · ћирилица' },
    { value: 'en', code: 'EN', label: 'English' },
];

const LanguageMenu = ({ variant = 'chip' }) => {
    const { lang, setLang, t } = useLanguage();
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const buttonRef = useRef(null);
    const optionRefs = useRef([]);

    const current = OPTIONS.find((o) => o.value === lang) ?? OPTIONS[0];

    const close = useCallback(() => {
        setOpen(false);
        buttonRef.current?.focus();
    }, []);

    useEffect(() => {
        if (!open) return undefined;

        const onPointerDown = (e) => {
            if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') close();
        };

        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('touchstart', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('touchstart', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open, close]);

    useEffect(() => {
        if (!open) return;
        const index = Math.max(0, OPTIONS.findIndex((o) => o.value === lang));
        optionRefs.current[index]?.focus();
    }, [open, lang]);

    const handleSelect = (value) => {
        setLang(value);
        close();
    };

    const handleMenuKeyDown = (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const active = optionRefs.current.indexOf(document.activeElement);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        const next = (active + step + OPTIONS.length) % OPTIONS.length;
        optionRefs.current[next]?.focus();
    };

    return (
        <div ref={rootRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-haspopup="true"
                aria-expanded={open}
                aria-label={t('lang.label')}
                className={
                    variant === 'floating'
                        ? 'w-[52px] h-[52px] p-0 grid place-items-center rounded-[17px] border-0 bg-surface shadow-pop text-ink text-[13px] font-extrabold tracking-wide cursor-pointer'
                        : 'h-9 px-2.5 flex items-center gap-1.5 rounded-full border-0 bg-surface-2 text-ink text-xs font-extrabold tracking-wide cursor-pointer'
                }
            >
                {variant !== 'floating' && <Icon name="globe" size={16} />}
                {current.code}
            </button>

            {open && (
                <div
                    role="menu"
                    onKeyDown={handleMenuKeyDown}
                    className="absolute right-0 top-full mt-2 z-[1100] min-w-60 whitespace-nowrap bg-surface rounded-2xl shadow-pop p-1.5 flex flex-col border border-hair"
                >
                    <div className="px-2.5 pt-2 pb-1.5 text-[11px] font-bold tracking-widest uppercase text-ink-3">
                        {lang === 'en' ? 'Language' : `${t('lang.menuTitle')} · Language`}
                    </div>
                    {OPTIONS.map((option, i) => {
                        const selected = option.value === lang;
                        return (
                            <button
                                key={option.value}
                                ref={(el) => {
                                    optionRefs.current[i] = el;
                                }}
                                type="button"
                                role="menuitemradio"
                                aria-checked={selected}
                                onClick={() => handleSelect(option.value)}
                                className={`flex items-center gap-2.5 p-2.5 rounded-[11px] border-0 text-sm font-bold cursor-pointer ${
                                    selected ? 'bg-accent-soft text-accent' : 'bg-transparent text-ink hover:bg-surface-2'
                                }`}
                            >
                                <span
                                    className={`w-[30px] h-[22px] rounded-md grid place-items-center text-[10.5px] font-extrabold shrink-0 ${
                                        selected ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-ink-2'
                                    }`}
                                >
                                    {option.code}
                                </span>
                                {option.label}
                                {selected && (
                                    <span className="ml-auto">
                                        <Icon name="check" size={18} />
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default LanguageMenu;
