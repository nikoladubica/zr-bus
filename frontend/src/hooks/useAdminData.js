import { useCallback, useEffect, useState } from 'react';

import { authFetch } from '../utils/api';

const ERRORS = {
    401: 'Prijava je istekla. Odjavi se i prijavi ponovo.',
    403: 'Samo administrator može da vidi ove podatke.',
    500: 'Greška na serveru (500). Proveri da li su pokrenute sve migracije iz backend/migrations.',
};

const load = async (url) => {
    const response = await authFetch(url);
    if (!response.ok) throw new Error(ERRORS[response.status] ?? `Greška na serveru (${response.status}).`);
    return response.json();
};

/** Loads an admin endpoint. While it reloads, `data` stays the previous answer. */
const useAdminData = (url) => {
    const [version, setVersion] = useState(0);
    const [result, setResult] = useState({ key: null, data: null, error: null });
    const key = `${url}#${version}`;

    useEffect(() => {
        let active = true;
        load(url).then(
            (data) => active && setResult({ key, data, error: null }),
            (error) => active && setResult((prev) => ({ key, data: prev.data, error: error.message })),
        );
        return () => {
            active = false;
        };
    }, [url, key]);

    const reload = useCallback(() => setVersion((v) => v + 1), []);

    return { data: result.data, error: result.error, loading: result.key !== key, reload };
};

export default useAdminData;
