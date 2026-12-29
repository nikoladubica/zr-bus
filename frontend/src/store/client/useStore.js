import { createStore, useStore as useZustandStore } from 'zustand';
import createLineSlice from './createLineSlice';
import createLocationSlice from './createLocationSlice';
import createAuthSlice from './createAuthSlice';
import createPlacesSlice from './createPlacesSlice';

const store = createStore((set, get) => ({
    ...createLineSlice(set, get),
    ...createLocationSlice(set, get),
    ...createAuthSlice(set, get),
    ...createPlacesSlice(set, get),
}));

// Prerendered pages know nothing about this device, so hydration starts without what is saved on it.
const hydrationState = { ...store.getInitialState(), places: [], favourites: [] };
const api = { ...store, getInitialState: () => hydrationState };

const useStore = (selector) => useZustandStore(api, selector);

export default Object.assign(useStore, api);
