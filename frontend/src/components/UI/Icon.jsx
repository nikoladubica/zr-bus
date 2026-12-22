const paths = {
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
    walk: <><circle cx="13" cy="4.5" r="1.8"/><path d="M9.5 21l2.2-6.2 2.8 2.7V21M8 12.5l2.5-4 3.5.6 2 3.4 2.5.8M10.5 8.5 9.3 14"/></>,
    star: <><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></>,
    pin: <><path d="M12 21s-7-6.2-7-11.2a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.6"/></>,
    route: <><circle cx="6" cy="18.5" r="2.2"/><circle cx="18" cy="5.5" r="2.2"/><path d="M8.2 18.5H16a3.3 3.3 0 0 0 0-6.6H8a3.2 3.2 0 0 1 0-6.4h7.8"/></>,
    lines: <><path d="M4 6.5h16M4 12h16M4 17.5h10"/></>,
    bookmark: <><path d="M6.5 3.5h11v17l-5.5-3.8-5.5 3.8z"/></>,
    clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
    compass: <><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8z"/></>,
    book: <><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19"/></>,
    cube: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/></>,
    play: <><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></>,
    pause: <><path d="M8 5v14M16 5v14" strokeWidth="3.5"/></>,
    eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></>,
    eyeOff: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M4 20 20 4"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    minus: <><path d="M5 12h14"/></>,
    fit: <><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></>,
    locate: <><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></>,
    chev: <><path d="m9 6 6 6-6 6"/></>,
    back: <><path d="m15 6-6 6 6 6"/></>,
    x: <><path d="M6 6l12 12M18 6 6 18"/></>,
    globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></>,
    check: <><path d="m5 12.5 4.5 4.5L19 7.5"/></>,
    lock: <><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></>,
    swapv: <><path d="M8 20V4M4.5 7.5 8 4l3.5 3.5M16 4v16m-3.5-3.5L16 20l3.5-3.5"/></>,
    bell: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></>,
    share: <><path d="M12 15V3.5m0 0L8 7.5m4-4 4 4"/><path d="M5 12v8h14v-8"/></>,
    nav: <><path d="m4 11 16-7-7 16-2-7z"/></>,
    train: <><rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 10h12M9 16l-2 4.5M15 16l2 4.5M8 19h8"/></>,
    hospital: <><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></>,
    home: <><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/></>,
    work: <><rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5v-2h6v2M3.5 12.5h17"/></>,
    shop: <><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></>,
    city: <><path d="M4 20V10l5-3v13M9 20V4l7 4v12M16 20v-8l4 2v6M3 20h18"/></>,
    chevDown: <><path d="m6 9 6 6 6-6"/></>,
    chevUp: <><path d="m6 15 6-6 6 6"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></>,
    moon: <><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></>,
    download: <><path d="M12 3.5v11m-4.5-4.5 4.5 4.5 4.5-4.5M5 20.5h14"/></>,
    ticket: <><path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" strokeDasharray="2 2"/></>,
    swap: <><path d="M7 4 3 8l4 4M3 8h13M17 20l4-4-4-4M21 16H8"/></>,
    bus: <><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8 17v3M16 17v3"/><circle cx="8.5" cy="13.5" r=".8" fill="currentColor"/><circle cx="15.5" cy="13.5" r=".8" fill="currentColor"/></>,
};

const Icon = ({ name, size = 20, className = '' }) => {
    const content = paths[name];
    if (!content) return null;

    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`flex-none ${className}`}
        >
            {content}
        </svg>
    );
};

export default Icon;
