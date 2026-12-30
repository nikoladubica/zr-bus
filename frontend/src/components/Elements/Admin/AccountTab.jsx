import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

import useAdminData from '../../../hooks/useAdminData';
import useStore from '../../../store/client/useStore';
import { AUTH_PASSWORD, AUTH_TWO_FACTOR, authFetch } from '../../../utils/api';

const MIN_PASSWORD = 12;

const REASONS = {
    password: 'Pogrešna lozinka.',
    code: 'Pogrešan ili već iskorišćen kod. Sačekaj novi kod i proveri da li je vreme na telefonu tačno.',
    weak: `Nova lozinka mora da ima bar ${MIN_PASSWORD} znakova, najviše 72, i da se razlikuje od stare.`,
    limit: 'Previše pokušaja. Sačekaj 15 minuta.',
    key: 'Na serveru nije podešen TWO_FACTOR_KEY.',
};

const post = async (url, body) => {
    const response = await authFetch(url, { method: 'POST', body: JSON.stringify(body) });
    const answer = await response.json().catch(() => ({}));
    if (response.ok) return answer;
    if (response.status === 401) throw new Error('Prijava je istekla. Odjavi se i prijavi ponovo.');
    throw new Error(REASONS[answer.reason] ?? `Greška na serveru (${response.status}).`);
};

/** Runs one request at a time and keeps its error for the form. */
const useSubmit = (action) => {
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const onSubmit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await action();
        } catch (failure) {
            setError(failure.message);
        }
        setBusy(false);
    };

    return { onSubmit, error, busy };
};

const Field = ({ label, id, onChange, ...input }) => (
    <div>
        <label className="win-label" htmlFor={id}>{label}</label>
        <input id={id} className="win-input" required onChange={(e) => onChange(e.target.value)} {...input} />
    </div>
);

const PasswordField = (props) => <Field type="password" autoComplete="current-password" {...props} />;

const CodeField = (props) => <Field type="text" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} {...props} />;

const Form = ({ submit, button, danger, children }) => (
    <form onSubmit={submit.onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 320 }}>
        {children}
        {submit.error && <p role="alert" style={{ margin: 0, color: '#a00000', fontWeight: 'bold' }}>{submit.error}</p>}
        <div>
            <button type="submit" className={`win-btn ${danger ? 'win-btn-danger' : 'win-btn-success'}`} disabled={submit.busy}>
                {submit.busy ? 'Sačekaj…' : button}
            </button>
        </div>
    </form>
);

const Section = ({ title, children }) => (
    <section style={{ background: '#ffffff', border: '1px solid #808080', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <b style={{ fontSize: 12 }}>{title}</b>
        {children}
    </section>
);

const Text = ({ children }) => <p style={{ margin: 0 }}>{children}</p>;

const PasswordForm = ({ needsCode }) => {
    const setToken = useStore((s) => s.setToken);
    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [repeat, setRepeat] = useState('');
    const [code, setCode] = useState('');
    const [done, setDone] = useState(false);

    const submit = useSubmit(async () => {
        setDone(false);
        if (next !== repeat) throw new Error('Nove lozinke se ne poklapaju.');
        const { access_token } = await post(AUTH_PASSWORD, { current, next, code });
        setToken(access_token);
        [setCurrent, setNext, setRepeat, setCode].forEach((clear) => clear(''));
        setDone(true);
    });

    return (
        <Section title="Promena lozinke">
            <Form submit={submit} button="Promeni lozinku">
                <PasswordField id="current-password" label="Trenutna lozinka" value={current} onChange={setCurrent} />
                <PasswordField id="new-password" label={`Nova lozinka (bar ${MIN_PASSWORD} znakova)`} value={next} onChange={setNext} autoComplete="new-password" minLength={MIN_PASSWORD} />
                <PasswordField id="repeat-password" label="Ponovi novu lozinku" value={repeat} onChange={setRepeat} autoComplete="new-password" />
                {needsCode && <CodeField id="password-code" label="Kod iz aplikacije" value={code} onChange={setCode} />}
            </Form>
            {done && <p role="status" style={{ margin: 0, color: '#0a5c1f', fontWeight: 'bold' }}>Lozinka je promenjena. Svi drugi uređaji su odjavljeni.</p>}
        </Section>
    );
};

const RecoveryCodes = ({ codes, onClose }) => {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(codes.join('\n'));
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    return (
        <Section title="Sačuvaj rezervne kodove">
            <Text>
                Prijava u dva koraka je uključena. Ako izgubiš telefon, umesto koda iz aplikacije unesi jedan od ovih kodova.
                Svaki važi samo jednom. <b>Ovo je jedini put da se prikazuju</b>, zato ih sačuvaj van telefona.
            </Text>
            <pre style={{ margin: 0, padding: 8, background: '#f0f0f0', border: '1px solid #c0c0c0', fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                {codes.join('\n')}
            </pre>
            <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="win-btn" onClick={copy}>{copied ? 'Kopirano' : 'Kopiraj'}</button>
                <button type="button" className="win-btn win-btn-success" onClick={onClose}>Kodovi su sačuvani</button>
            </div>
        </Section>
    );
};

const TurnOn = ({ onEnabled }) => {
    const setToken = useStore((s) => s.setToken);
    const [password, setPassword] = useState('');
    const [setup, setSetup] = useState(null);
    const [code, setCode] = useState('');

    const start = useSubmit(async () => {
        setSetup(await post(`${AUTH_TWO_FACTOR}/setup`, { password }));
        setPassword('');
    });
    const confirm = useSubmit(async () => {
        const { recovery_codes, access_token } = await post(`${AUTH_TWO_FACTOR}/enable`, { code });
        setToken(access_token);
        onEnabled(recovery_codes);
    });

    if (!setup) {
        return (
            <Section title="Prijava u dva koraka: isključena">
                <Text>Uz lozinku ćeš pri prijavi unositi i kod iz aplikacije Google Authenticator.</Text>
                <Form submit={start} button="Uključi">
                    <PasswordField id="setup-password" label="Lozinka" value={password} onChange={setPassword} />
                </Form>
            </Section>
        );
    }

    return (
        <Section title="Poveži Google Authenticator">
            <Text>1. U aplikaciji dodirni +, pa „Skeniraj QR kôd”.</Text>
            <QRCodeSVG value={setup.uri} size={190} marginSize={4} title="QR kod za Google Authenticator" />
            <Text>
                Ako si na telefonu, <a href={setup.uri} style={{ color: '#0a246a', textDecoration: 'underline' }}>otvori ga u aplikaciji</a> ili
                izaberi unos ključa i prepiši: <code style={{ overflowWrap: 'anywhere', fontSize: 12 }}>{setup.secret.match(/.{1,4}/g).join(' ')}</code>
            </Text>
            <Text>2. Unesi šestocifreni kod koji aplikacija prikaže.</Text>
            <Form submit={confirm} button="Potvrdi">
                <CodeField id="confirm-code" label="Kod iz aplikacije" value={code} onChange={setCode} inputMode="numeric" />
            </Form>
        </Section>
    );
};

const TurnOff = ({ recoveryLeft, onDisabled }) => {
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');

    const submit = useSubmit(async () => {
        await post(`${AUTH_TWO_FACTOR}/disable`, { password, code });
        onDisabled();
    });

    return (
        <Section title="Prijava u dva koraka: uključena">
            <Text>
                Preostalo rezervnih kodova: <b>{recoveryLeft}</b>. Za nove kodove ili nov telefon isključi prijavu u dva koraka, pa je
                ponovo uključi.
            </Text>
            <Form submit={submit} button="Isključi" danger>
                <PasswordField id="disable-password" label="Lozinka" value={password} onChange={setPassword} />
                <CodeField id="disable-code" label="Kod iz aplikacije ili rezervni kod" value={code} onChange={setCode} />
            </Form>
        </Section>
    );
};

const AccountTab = () => {
    const { data: status, error, reload } = useAdminData(AUTH_TWO_FACTOR);
    const [codes, setCodes] = useState(null);

    const twoFactor = () => {
        if (codes) return <RecoveryCodes codes={codes} onClose={() => setCodes(null)} />;
        if (status.enabled) return <TurnOff recoveryLeft={status.recovery_left} onDisabled={reload} />;
        if (status.available) return <TurnOn onEnabled={(list) => { setCodes(list); reload(); }} />;
        return (
            <Section title="Prijava u dva koraka: nije podešena">
                <Text>{REASONS.key} Dodaj ga u .env backenda (bar 32 znaka) i ponovo pokreni backend.</Text>
            </Section>
        );
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11, color: '#000000', textAlign: 'left' }}>
            {error && <p role="alert" style={{ margin: 0, color: '#a00000', fontWeight: 'bold' }}>{error}</p>}
            {status && twoFactor()}
            {status && <PasswordForm needsCode={status.enabled || !!codes} />}
        </div>
    );
};

export default AccountTab;
