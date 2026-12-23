import { useEffect, useState } from 'react';

import { useSSGData } from '../context/SSGDataContext.jsx';
import { SUBURBAN_API } from '../utils/api';

const getJson = (url) =>
    fetch(url).then((res) => {
        if (res.status === 404) return { notFound: true };
        if (!res.ok) throw new Error(res.status);
        return res.json().then((data) => ({ data }));
    });

// Villages around Zrenjanin and the lines serving them. Prerendered pages get the data from SSG.
export const useVillages = () => {
    const ssgData = useSSGData();
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(() =>
        ssgData?.villages ? { attempt: 0, status: 'ready', villages: ssgData.villages } : null,
    );
    const hasResult = result?.attempt === attempt;

    useEffect(() => {
        if (hasResult) return undefined;
        let cancelled = false;
        getJson(SUBURBAN_API)
            .then(({ data }) => {
                if (!cancelled) setResult({ attempt, status: data ? 'ready' : 'error', villages: data ?? [] });
            })
            .catch(() => {
                if (!cancelled) setResult({ attempt, status: 'error', villages: [] });
            });
        return () => {
            cancelled = true;
        };
    }, [attempt, hasResult]);

    return {
        villages: result?.villages ?? [],
        status: hasResult ? result.status : 'loading',
        retry: () => setAttempt((n) => n + 1),
    };
};

export const useVillage = (slug) => {
    const ssgData = useSSGData();
    const [result, setResult] = useState(() =>
        ssgData?.village ? { slug: ssgData.village.slug, status: 'ready', village: ssgData.village } : null,
    );
    const hasResult = result?.slug === slug;

    useEffect(() => {
        if (hasResult) return undefined;
        let cancelled = false;
        getJson(`${SUBURBAN_API}/${encodeURIComponent(slug)}`)
            .then(({ data, notFound }) => {
                if (!cancelled) setResult({ slug, status: notFound ? 'notfound' : 'ready', village: data ?? null });
            })
            .catch(() => {
                if (!cancelled) setResult({ slug, status: 'error', village: null });
            });
        return () => {
            cancelled = true;
        };
    }, [slug, hasResult]);

    return {
        village: hasResult ? result.village : null,
        status: hasResult ? result.status : 'loading',
    };
};
