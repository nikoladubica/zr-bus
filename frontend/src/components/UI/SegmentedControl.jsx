const SegmentedControl = ({ options = [], value, onChange, className = '' }) => {
    return (
        <div role="tablist" className={`inline-flex w-full bg-surface-2 rounded-xl p-[3px] ${className}`}>
            {options.map((option) => {
                const selected = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => onChange?.(option.value)}
                        className={`flex-1 px-2.5 py-2 rounded-[9px] border-0 font-bold text-[13px] text-center whitespace-nowrap overflow-hidden text-ellipsis cursor-pointer ${
                            selected ? 'bg-surface text-ink shadow-pop-sm' : 'bg-transparent text-ink-2'
                        }`}
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
};

export default SegmentedControl;
