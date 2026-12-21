export const SHELL_ROUTES = [
    {
        key: 'explore',
        path: '/',
        end: true,
        snap: 'half',
        hintKey: 'hint.explore',
        tab: { icon: 'pin', labelKey: 'nav.nearby' },
        nav: { icon: 'compass', labelKey: 'nav.explore' },
    },
    {
        key: 'planner',
        path: '/planer',
        snap: 'full',
        hintKey: 'hint.planner',
        tab: { icon: 'route', labelKey: 'nav.planner' },
        nav: { icon: 'route', labelKey: 'nav.planner' },
    },
    {
        key: 'lines',
        path: '/linije',
        snap: 'half',
        hintKey: 'hint.lines',
        tab: { icon: 'lines', labelKey: 'nav.lines' },
        nav: { icon: 'lines', labelKey: 'nav.lines' },
    },
    {
        key: 'saved',
        path: '/sacuvano',
        snap: 'half',
        hintKey: 'hint.saved',
        tab: { icon: 'bookmark', labelKey: 'nav.saved' },
        nav: null,
    },
    {
        key: 'guide',
        path: '/vodic',
        snap: 'full',
        hintKey: 'hint.guide',
        tab: null,
        nav: { icon: 'book', labelKey: 'nav.guide' },
    },
];

export const DESKTOP_INSETS = { top: 68, right: 70, bottom: 0, left: 436 };

export const TAB_BAR_HEIGHT = 88;

export const resolveShellRoute = (pathname) =>
    SHELL_ROUTES.find((route) =>
        route.end ? pathname === route.path : pathname === route.path || pathname.startsWith(`${route.path}/`),
    ) ?? SHELL_ROUTES[0];
