const LogoMark = ({ size = 34, className = '' }) => (
    <span
        aria-hidden="true"
        className={`grid place-items-center flex-none bg-accent text-accent-ink font-black tracking-[-0.03em] ${className}`}
        style={{
            width: size,
            height: size,
            borderRadius: size >= 38 ? 12 : 11,
            fontSize: size >= 38 ? 14 : 13,
        }}
    >
        ZR
    </span>
);

export default LogoMark;
