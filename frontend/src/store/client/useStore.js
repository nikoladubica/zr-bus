import { create } from 'zustand';
import createLineSlice from './createLineSlice';
import createAuthSlice from './createAuthSlice';
import createPlacesSlice from './createPlacesSlice';

const useStore = create((set, get) => ({
    ...createLineSlice(set, get),
    ...createAuthSlice(set, get),
    ...createPlacesSlice(set, get),
}));

export default useStore;
