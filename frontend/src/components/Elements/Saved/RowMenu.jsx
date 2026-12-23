import { useEffect, useRef, useState } from 'react';

import useLanguage from '../../../hooks/useLanguage';

const RowMenu = ({ label, onEdit, onRemove }) => {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event) => {
            if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
        };
        const onKeyDown = (event) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('touchstart', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('touchstart', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const run = (action) => () => {
        setOpen(false);
        action();
    };

    return (
        <div ref={rootRef} className="relative flex-none">
            <button
                type="button"
                aria-haspopup="true"
                aria-expanded={open}
                aria-label={`${t('saved.menu')}: ${label}`}
                onClick={() => setOpen((value) => !value)}
                className="grid place-items-center w-10 h-10 p-0 border-0 rounded-control bg-transparent text-ink-2 cursor-pointer"
            >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                    <circle cx="5" cy="12" r="1.8" />
                    <circle cx="12" cy="12" r="1.8" />
                    <circle cx="19" cy="12" r="1.8" />
                </svg>
            </button>
            {open && (
                <div
                    role="menu"
                    className="absolute right-0 top-full mt-1 z-20 min-w-40 flex flex-col p-1.5 rounded-2xl border border-hair bg-surface shadow-pop"
                >
                    <button
                        type="button"
                        role="menuitem"
                        onClick={run(onEdit)}
                        className="h-10 px-3 border-0 rounded-[11px] bg-transparent text-left text-sm font-bold text-ink cursor-pointer hover:bg-surface-2"
                    >
                        {t('saved.edit')}
                    </button>
                    <button
                        type="button"
                        role="menuitem"
                        onClick={run(onRemove)}
                        className="h-10 px-3 border-0 rounded-[11px] bg-transparent text-left text-sm font-bold text-ink cursor-pointer hover:bg-surface-2"
                    >
                        {t('saved.remove')}
                    </button>
                </div>
            )}
        </div>
    );
};

export default RowMenu;
