import Icon from './Icon';

const TimeChip = ({ icon, children, active = false, flat = false, onClick, className = '' }) => {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`h-[34px] pl-[11px] pr-2.5 rounded-[11px] border-0 flex items-center gap-1.5 font-bold text-[13px] tnum cursor-pointer ${
                active ? 'bg-ink text-surface' : flat ? 'bg-surface-2 text-ink' : 'bg-surface text-ink shadow-pop-sm'
            } ${className}`}
        >
            {icon && <Icon name={icon} size={15} />}
            {children}
        </button>
    );
};

export default TimeChip;
