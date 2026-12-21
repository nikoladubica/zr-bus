const Chip = ({ children, onClick, accent = false, className = '' }) => {
    const Tag = onClick ? 'button' : 'div';

    return (
        <Tag
            {...(onClick ? { type: 'button', onClick } : {})}
            className={`flex-none flex items-center gap-2 px-3 py-[9px] rounded-chip border-0 font-bold text-sm ${
                accent ? 'text-accent bg-accent-soft' : 'text-ink bg-surface-2'
            } ${onClick ? 'cursor-pointer' : ''} ${className}`}
        >
            {children}
        </Tag>
    );
};

export default Chip;
