import { luminance } from '../../utils/helpers';

const sizes = {
    sm: 'min-w-6 h-[19px] text-[11.5px] rounded-[5px] px-1',
    md: 'min-w-[34px] h-7 text-[15px] rounded-badge px-[7px]',
    lg: 'min-w-[52px] h-11 text-2xl rounded-xl px-[7px]',
};

const LineBadge = ({ number, color = '#2F5BFF', size = 'md' }) => {
    const textColor = luminance(color) > 0.45 ? '#0E1726' : '#FFFFFF';

    return (
        <span
            className={`inline-grid place-items-center flex-none font-extrabold leading-none tracking-[-0.02em] tnum ${sizes[size] || sizes.md}`}
            style={{ background: color, color: textColor }}
        >
            {number}
        </span>
    );
};

export default LineBadge;
