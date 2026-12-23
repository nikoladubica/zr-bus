import useStore from '../store/client/useStore';

export const mapView = {
    get: () => useStore.getState().mapView,
    set: (patch) => useStore.getState().setMapView(patch),
    reset: () => useStore.getState().resetMapView(),
    fit: (target) => useStore.getState().requestMapFit(target),
};

export default mapView;
