import { useState } from 'react';

import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import usePwaInstall, { isPwaInstalled } from '../../../hooks/usePwaInstall';
import { notificationSupport } from '../../../utils/reminders';

const Note = ({ icon, children }) => (
    <p className="mt-1.5 mb-0 flex items-start gap-1.5 text-xs font-semibold text-ink-3">
        <Icon name={icon} size={14} />
        <span>{children}</span>
    </p>
);

/** reminder: the pending entry of utils/reminders, or null. `tooLate` when its time has already passed. */
const ReminderButton = ({ reminder, lead, alertTime, leaveTime, tooLate, onToggle }) => {
    const { t } = useLanguage();
    const { canInstall, install } = usePwaInstall();
    const [busy, setBusy] = useState(false);
    const support = notificationSupport();

    const toggle = async () => {
        setBusy(true);
        try {
            await onToggle();
        } finally {
            setBusy(false);
        }
    };

    if (support === 'none') return null;
    if (support === 'install') return <Note icon="bell">{t('reminder.installApple', { n: lead })}</Note>;

    const detail = tooLate ? t('reminder.tooLate', { n: lead }) : t('reminder.times', { alert: alertTime, leave: leaveTime });

    return (
        <>
            <button
                type="button"
                aria-pressed={!!reminder}
                aria-busy={busy}
                disabled={busy || (!reminder && tooLate)}
                onClick={toggle}
                className={`mt-2 w-full min-h-[50px] px-3.5 py-1.5 flex items-center gap-3 rounded-[15px] border-0 text-left cursor-pointer disabled:cursor-default ${
                    reminder ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-ink'
                }`}
            >
                <Icon name="bell" size={20} className="flex-none" />
                <span className="flex-1 min-w-0 flex flex-col leading-tight">
                    <span className="text-[14.5px] font-extrabold">
                        {t(reminder ? 'reminder.on' : 'reminder.set', { n: lead })}
                    </span>
                    <small className={`tnum text-xs font-bold ${reminder ? '' : 'text-ink-2'}`}>{detail}</small>
                </span>
                {reminder && <span className="flex-none text-[13px] font-extrabold">{t('reminder.cancel')}</span>}
            </button>
            {reminder && <Note icon="bell">{t(reminder.via === 'push' ? 'reminder.viaPush' : 'reminder.viaLocal')}</Note>}
            {reminder && canInstall && !isPwaInstalled() && (
                <button
                    type="button"
                    onClick={install}
                    className="mt-2 inline-flex items-center gap-2 h-9 px-3 rounded-[11px] border-0 bg-surface-2 text-ink text-[13px] font-bold cursor-pointer"
                >
                    <Icon name="download" size={16} />
                    {t('reminder.install')}
                </button>
            )}
        </>
    );
};

export default ReminderButton;
