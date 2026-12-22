import Icon from './Icon';

const sizes = {
    40: 'w-10 h-10 rounded-control',
    50: 'w-[50px] h-[50px] rounded-[15px]',
};

const IconButton = ({ icon, label, size = 40, active = false, className = '', onClick, ...rest }) => {
    return (
        <button
            type="button"
            aria-label={label}
            aria-pressed={active}
            onClick={onClick}
            className={`grid place-items-center flex-none p-0 border-0 cursor-pointer transition-colors ${sizes[size] || sizes[40]} ${
                active
                    ? 'text-[#F5A524] bg-[color-mix(in_oklab,#F5A524_16%,var(--surface))] [&_svg]:fill-[#F5A524]'
                    : 'text-ink-2 bg-surface-2'
            } ${className}`}
            {...rest}
        >
            <Icon name={icon} size={size === 50 ? 24 : 20} />
        </button>
    );
};

export default IconButton;
