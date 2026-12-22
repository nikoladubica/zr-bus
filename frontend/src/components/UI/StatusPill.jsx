const StatusPill = ({ children, soon = false, className = '' }) => {
    return (
        <span
            className={`flex-none whitespace-nowrap font-extrabold text-[12.5px] px-[9px] py-1 rounded-[9px] tnum ${
                soon ? 'bg-[color-mix(in_oklab,var(--soon)_14%,var(--surface))] text-soon' : 'bg-surface-2 text-ink'
            } ${className}`}
        >
            {children}
        </span>
    );
};

export default StatusPill;
