const Eyebrow = ({ children, className = '' }) => {
    return (
        <div className={`text-[11.5px] font-bold uppercase tracking-[0.09em] text-ink-3 ${className}`}>
            {children}
        </div>
    );
};

export default Eyebrow;
