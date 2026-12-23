import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import useLanguage from '../../hooks/useLanguage';

const PEEK_VISIBLE = 112;
const HALF_RATIO = 0.43;
const TAP_SLOP = 6;
const SNAP_ORDER = ['peek', 'half', 'full'];

const BottomSheet = ({
    children,
    snapTo = 'peek',
    onSnapChange,
    onHeightChange,
    topOffset = 118,
    bottomInset = 0,
    className = '',
}) => {
    const { t } = useLanguage();
    const [viewportH, setViewportH] = useState(800);
    const [dragTop, setDragTop] = useState(null);
    const drag = useRef(null);
    const heightCb = useRef(onHeightChange);
    heightCb.current = onHeightChange;

    useEffect(() => {
        const update = () => setViewportH(window.innerHeight);
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);

    const snaps = useMemo(() => {
        const full = Math.min(topOffset, viewportH);
        const peek = Math.max(full, viewportH - bottomInset - PEEK_VISIBLE);
        const half = Math.min(peek, Math.max(full, Math.round(viewportH * HALF_RATIO)));
        return { peek, half, full };
    }, [topOffset, bottomInset, viewportH]);

    const top = dragTop ?? snaps[snapTo] ?? snaps.peek;
    const isDragging = dragTop !== null;

    useEffect(() => {
        if (!isDragging) heightCb.current?.(Math.max(0, viewportH - top));
    }, [top, viewportH, isDragging]);

    const toggle = useCallback(() => {
        onSnapChange?.(snapTo === 'full' ? 'half' : 'full');
    }, [snapTo, onSnapChange]);

    const onPointerDown = (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startY: e.clientY, startTop: top, moved: false, top };
    };

    const onPointerMove = (e) => {
        const state = drag.current;
        if (!state) return;
        const dy = e.clientY - state.startY;
        if (!state.moved && Math.abs(dy) < TAP_SLOP) return;
        state.moved = true;
        state.top = Math.max(snaps.full, Math.min(snaps.peek, state.startTop + dy));
        setDragTop(state.top);
    };

    const onPointerUp = () => {
        const state = drag.current;
        drag.current = null;
        if (!state) return;
        if (!state.moved) {
            toggle();
            return;
        }
        const [name] = Object.entries(snaps).reduce((best, curr) =>
            Math.abs(curr[1] - state.top) < Math.abs(best[1] - state.top) ? curr : best,
        );
        setDragTop(null);
        onSnapChange?.(name);
    };

    const onClick = (e) => {
        if (e.detail === 0) toggle();
    };

    const stepSnap = useCallback(
        (direction) => {
            const index = SNAP_ORDER.indexOf(snapTo);
            const next = SNAP_ORDER[Math.max(0, Math.min(SNAP_ORDER.length - 1, index + direction))];
            if (next !== snapTo) onSnapChange?.(next);
        },
        [snapTo, onSnapChange],
    );

    const onHandleKeyDown = (e) => {
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            stepSnap(1);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            stepSnap(-1);
        }
    };

    const onSheetKeyDown = (e) => {
        if (e.key !== 'Escape' || e.defaultPrevented || snapTo !== 'full') return;
        e.preventDefault();
        onSnapChange?.('half');
    };

    return (
        <>
            <div
                role="dialog"
                aria-modal="false"
                aria-label={t('shell.sheetLabel')}
                onKeyDown={onSheetKeyDown}
                className={`fixed left-0 right-0 bottom-0 z-[600] flex flex-col bg-surface rounded-t-sheet shadow-[0_-6px_28px_rgba(14,23,38,0.14)] ${className}`}
                style={{
                    top,
                    transition: isDragging ? 'none' : 'top 0.38s cubic-bezier(0.2, 0.85, 0.25, 1)',
                }}
            >
                <button
                    type="button"
                    aria-label={t('shell.sheetHandle')}
                    aria-expanded={snapTo !== 'peek'}
                    onKeyDown={onHandleKeyDown}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    onClick={onClick}
                    className="shrink-0 flex justify-center items-center w-full h-8 p-0 border-0 bg-transparent rounded-none touch-none cursor-grab active:cursor-grabbing"
                >
                    <span className="w-10 h-[5px] rounded-full bg-surface-3" />
                </button>
                <span role="status" className="sr-only">{t(`shell.sheet${snapTo === 'full' ? 'Full' : snapTo === 'half' ? 'Half' : 'Peek'}`)}</span>

                <div
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
                    style={{ paddingBottom: `calc(${bottomInset}px + env(safe-area-inset-bottom, 0px))` }}
                >
                    {children}
                </div>
            </div>
        </>
    );
};

export default BottomSheet;
