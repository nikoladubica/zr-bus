import { useState } from 'react';

import { dayLabel } from './visitDays';

const HEIGHT = 180;
const BAR_COLOR = '#2255cc';
const BAR_ACTIVE_COLOR = '#0a246a';
const GRID_COLOR = '#d9d9d9';
const MUTED = '#555555';
const MAX_TICKS = 4;

const stepFor = (max) => {
    const rough = Math.max(1, max / MAX_TICKS);
    const power = 10 ** Math.floor(Math.log10(rough));
    return [1, 2, 5, 10].map((n) => n * power).find((step) => step >= rough);
};

const ticksFor = (max) => {
    const step = stepFor(max);
    const count = Math.max(1, Math.ceil(max / step));
    return Array.from({ length: count + 1 }, (_, i) => i * step);
};

/** Visitors per day. days: [{ day, visitors, new_visitors }], oldest first. */
const VisitsChart = ({ days }) => {
    const [active, setActive] = useState(null);
    const ticks = ticksFor(Math.max(...days.map((d) => d.visitors)));
    const top = ticks[ticks.length - 1];
    const shown = days[active];
    const middle = Math.floor((days.length - 1) / 2);

    const onKeyDown = (e) => {
        const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!move) return;
        e.preventDefault();
        setActive((i) => Math.min(days.length - 1, Math.max(0, (i ?? days.length - 1) + move)));
    };

    return (
        <div style={{ background: '#ffffff', border: '1px solid #808080', padding: '34px 12px 8px 8px', fontSize: 11, color: '#000000' }}>
            <div style={{ display: 'flex', gap: 6 }}>
                <div aria-hidden="true" style={{ position: 'relative', height: HEIGHT, minWidth: 24, color: MUTED, fontVariantNumeric: 'tabular-nums' }}>
                    <span style={{ visibility: 'hidden' }}>{top}</span>
                    {ticks.map((tick) => (
                        <span key={tick} style={{ position: 'absolute', right: 0, bottom: (tick / top) * HEIGHT, transform: 'translateY(50%)' }}>
                            {tick}
                        </span>
                    ))}
                </div>

                <div
                    role="group"
                    tabIndex={0}
                    aria-label="Broj posetilaca po danu. Strelice levo i desno menjaju dan."
                    onKeyDown={onKeyDown}
                    onFocus={() => setActive((i) => i ?? days.length - 1)}
                    onBlur={() => setActive(null)}
                    onPointerLeave={() => setActive(null)}
                    style={{ position: 'relative', flex: 1, minWidth: 0, height: HEIGHT, display: 'flex' }}
                >
                    {ticks.map((tick) => (
                        <div
                            key={tick}
                            style={{
                                position: 'absolute',
                                left: 0,
                                right: 0,
                                bottom: (tick / top) * HEIGHT,
                                height: 1,
                                background: tick === 0 ? '#808080' : GRID_COLOR,
                            }}
                        />
                    ))}
                    {days.map(({ day, visitors }, i) => (
                        <div
                            key={day}
                            onPointerEnter={() => setActive(i)}
                            onPointerDown={() => setActive(i)}
                            style={{ position: 'relative', flex: 1, minWidth: 0, padding: '0 1px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
                        >
                            <div
                                style={{
                                    width: '100%',
                                    maxWidth: 24,
                                    height: (visitors / top) * HEIGHT,
                                    minHeight: visitors ? 2 : 0,
                                    borderRadius: '4px 4px 0 0',
                                    background: i === active ? BAR_ACTIVE_COLOR : BAR_COLOR,
                                }}
                            />
                        </div>
                    ))}
                    {shown && (
                        <div
                            role="status"
                            style={{
                                position: 'absolute',
                                bottom: '100%',
                                left: `${((active + 0.5) / days.length) * 100}%`,
                                transform: `translateX(-${((active + 0.5) / days.length) * 100}%)`,
                                marginBottom: 4,
                                padding: '3px 6px',
                                background: '#ffffe1',
                                border: '1px solid #000000',
                                whiteSpace: 'nowrap',
                                pointerEvents: 'none',
                            }}
                        >
                            <b>{shown.visitors}</b> · {dayLabel(shown.day)} · novih {shown.new_visitors}
                        </div>
                    )}
                </div>
            </div>
            <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, paddingLeft: 30, color: MUTED }}>
                {[0, middle, days.length - 1].map((i) => <span key={i}>{dayLabel(days[i].day)}</span>)}
            </div>
        </div>
    );
};

export default VisitsChart;
