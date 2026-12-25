import { useEffect } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import { bboxOf, CORE_BBOX, journeyPoints, normalizeBbox } from '../../../utils/mapGeometry';
import useStore from '../../../store/client/useStore';

const MARGIN = 40;
const MIN_VISIBLE = 80;
// People can zoom out further by hand, but framing on its own must not shrink the city that much.
const FIT_MIN_ZOOM = 11;

const clampPadding = (insets, width, height) => {
    const padding = {
        top: insets.top + MARGIN,
        right: insets.right + MARGIN,
        bottom: insets.bottom + MARGIN,
        left: insets.left + MARGIN,
    };
    const vertical = padding.top + padding.bottom;
    const horizontal = padding.left + padding.right;
    const scaleY = vertical > height - MIN_VISIBLE ? Math.max(height - MIN_VISIBLE, 0) / vertical : 1;
    const scaleX = horizontal > width - MIN_VISIBLE ? Math.max(width - MIN_VISIBLE, 0) / horizontal : 1;
    return {
        top: padding.top * scaleY,
        bottom: padding.bottom * scaleY,
        left: padding.left * scaleX,
        right: padding.right * scaleX,
    };
};

const MapFit = ({ stops }) => {
    const { current: mapRef } = useMap();
    const mapFit = useStore((state) => state.mapFit);

    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map || !mapFit) return;

        const { target } = mapFit;
        let bbox;
        if (target === 'core') bbox = CORE_BBOX;
        else if (target === 'all') bbox = bboxOf(stops.map((stop) => [Number(stop.location.lng), Number(stop.location.lat)]));
        else if (target === 'journey') bbox = bboxOf(journeyPoints(useStore.getState().mapView.journey));
        else bbox = normalizeBbox(target);
        if (!bbox) return;

        const canvas = map.getCanvas();
        const camera = map.cameraForBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]], {
            padding: clampPadding(useStore.getState().mapInsets, canvas.clientWidth, canvas.clientHeight),
            // flyTo leaves its padding on the map; adding ours to it would leave no room for the bounds.
            absolutePadding: true,
            maxZoom: 17,
        });
        if (camera) map.flyTo({ ...camera, zoom: Math.max(camera.zoom, FIT_MIN_ZOOM) });
        // Only a new request should move the camera, not stop-list refreshes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mapFit?.seq, mapRef]);

    return null;
};

export default MapFit;
