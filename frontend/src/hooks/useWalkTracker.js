import { useEffect, useRef, useState } from 'react';

import { isInCityArea } from '../utils/cityArea';
import { addFix, createDemoWalk, createFakeFeed, createPace, effectivePace, MAX_ACCURACY_M, WEAK_SIGNAL_MS } from '../utils/kreni';
import useStore from '../store/client/useStore';

const fakeParams = () => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('fakepos')) return null;
    return {
        paceMPerMin: Number(params.get('fakepos')) || 80,
        startM: Number(params.get('fakestart')) || 420,
        weakAfterMs: params.has('fakeweak') ? Number(params.get('fakeweak')) * 1000 : null,
    };
};

const demoWalkTo = (stop) => {
    const { demoLocation, walkGraph } = useStore.getState();
    if (!demoLocation) return null;
    const end = [stop.lng, stop.lat];
    const street = walkGraph?.path(demoLocation, stop) ?? [[demoLocation.lng, demoLocation.lat]];
    return createDemoWalk([...street, end]);
};

const useWalkTracker = ({ stop, onResume }) => {
    const setCurrentLocation = useStore((state) => state.setCurrentLocation);
    const [position, setPosition] = useState(null);
    const [pace, setPace] = useState(createPace);
    const [weak, setWeak] = useState(false);
    const [permission, setPermission] = useState('pending');
    const lastGoodRef = useRef(0);
    const resumeRef = useRef(onResume);

    useEffect(() => {
        resumeRef.current = onResume;
    }, [onResume]);

    useEffect(() => {
        const fake = fakeParams();
        const demoWalk = fake ? null : demoWalkTo(stop);
        if (!fake && !demoWalk && (typeof navigator === 'undefined' || !navigator.geolocation)) {
            queueMicrotask(() => setPermission('unavailable'));
            return undefined;
        }

        let stopWatch = null;
        let wakeLock = null;

        const onFix = (pos) => {
            const { latitude, longitude, accuracy, speed } = pos.coords;
            if (!fake && !isInCityArea(latitude, longitude)) {
                setPermission('outside');
                setCurrentLocation(latitude, longitude);
                return;
            }
            if (accuracy != null && accuracy > MAX_ACCURACY_M) return;
            lastGoodRef.current = Date.now();
            setWeak(false);
            setPermission('granted');
            setPosition({ lat: latitude, lng: longitude, accuracy });
            setCurrentLocation(latitude, longitude);
            setPace((prev) => addFix(prev, { lat: latitude, lng: longitude, speed, accuracy, t: pos.timestamp ?? Date.now() }));
        };

        const onError = (error) => {
            if (error.code === 1) setPermission('denied');
        };

        const startWatch = () => {
            if (stopWatch) return;
            lastGoodRef.current = Date.now();
            if (fake) {
                stopWatch = createFakeFeed(stop, fake)(onFix);
                return;
            }
            if (demoWalk) {
                stopWatch = demoWalk(onFix);
                return;
            }
            const id = navigator.geolocation.watchPosition(onFix, onError, {
                enableHighAccuracy: true,
                maximumAge: 0,
                timeout: 20000,
            });
            stopWatch = () => navigator.geolocation.clearWatch(id);
        };

        const endWatch = () => {
            stopWatch?.();
            stopWatch = null;
        };

        const acquireLock = async () => {
            if (!navigator.wakeLock || wakeLock) return;
            try {
                wakeLock = await navigator.wakeLock.request('screen');
                wakeLock.addEventListener('release', () => {
                    wakeLock = null;
                });
            } catch {
                wakeLock = null;
            }
        };

        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                endWatch();
                return;
            }
            startWatch();
            acquireLock();
            resumeRef.current?.();
        };

        startWatch();
        acquireLock();
        document.addEventListener('visibilitychange', onVisibility);
        const weakTimer = setInterval(() => {
            if (stopWatch && Date.now() - lastGoodRef.current > WEAK_SIGNAL_MS) setWeak(true);
        }, 2000);

        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            clearInterval(weakTimer);
            endWatch();
            wakeLock?.release().catch(() => {});
            wakeLock = null;
            // The demo walk moved the marker; put it back where the visitor placed it.
            const { demoLocation } = useStore.getState();
            if (demoLocation) setCurrentLocation(demoLocation.lat, demoLocation.lng);
        };
    }, [stop, setCurrentLocation]);

    return {
        position,
        weak,
        permission,
        pace: effectivePace(pace),
        measured: pace.pace != null,
        standing: pace.standing,
    };
};

export default useWalkTracker;
