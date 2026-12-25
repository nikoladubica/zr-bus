import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { MapProvider } from 'react-map-gl/maplibre';

import ClientOnly from '../Map/ClientOnly';
import loadMap from '../Map/loadMap';
import MapBoundary from '../Map/MapBoundary';
import DesktopChrome from './DesktopChrome';
import LocationDialog from './LocationDialog';
import MapRetryNotice from './MapRetryNotice';
import MobileChrome from './MobileChrome';
import { resolveShellRoute } from './shellRoutes';
import useMediaQuery from '../../../hooks/useMediaQuery';
import useStore from '../../../store/client/useStore';

const Map = lazy(loadMap);

const MapFallback = () => (
    <div className="w-full h-full flex items-center justify-center bg-surface-2">
        <div className="w-8 h-8 rounded-full border-2 border-surface-3 border-t-transparent animate-spin" />
    </div>
);

const AppShell = () => {
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const { pathname } = useLocation();
    const route = resolveShellRoute(pathname);
    const snapSheetTo = useStore((state) => state.snapSheetTo);
    const stopDemoPicking = useStore((state) => state.stopDemoPicking);

    useEffect(() => {
        stopDemoPicking();
        snapSheetTo(route.snap);
    }, [route.key, route.snap, snapSheetTo, stopDemoPicking]);

    return (
        <MapProvider>
            <div className="fixed inset-0 overflow-hidden bg-bg text-ink text-left">
                <div className="absolute inset-0">
                    <ClientOnly fallback={<MapFallback />}>
                        {() => (
                            <MapBoundary>
                                <Suspense fallback={<MapFallback />}>
                                    <Map />
                                </Suspense>
                            </MapBoundary>
                        )}
                    </ClientOnly>
                </div>

                {pathname === '/kreni' ? (
                    <>
                        <Outlet />
                        <div className="absolute z-[5] left-3.5 right-[72px] top-[calc(env(safe-area-inset-top,0px)+7.25rem)] flex">
                            <MapRetryNotice />
                        </div>
                    </>
                ) : isDesktop ? (
                    <DesktopChrome route={route}>
                        <Outlet />
                    </DesktopChrome>
                ) : (
                    <MobileChrome>
                        <Outlet />
                    </MobileChrome>
                )}

                <LocationDialog />
            </div>
        </MapProvider>
    );
};

export default AppShell;
