import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);

export default useHydrated;
