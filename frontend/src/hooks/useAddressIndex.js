import { useEffect, useSyncExternalStore } from 'react';

import { getAddressState, loadAddresses, subscribeAddresses } from '../utils/addresses';

// The address file is loaded the first time `enabled` is true (someone typed an address or opened an addr: link).
const useAddressIndex = (enabled) => {
    const { index, failed } = useSyncExternalStore(subscribeAddresses, getAddressState, getAddressState);

    useEffect(() => {
        if (enabled && !index && !failed) loadAddresses().catch(() => {});
    }, [enabled, index, failed]);

    return index;
};

export default useAddressIndex;
