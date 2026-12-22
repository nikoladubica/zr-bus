const Card = ({ className = '', children }) => {
    return (
        <div className={`bg-surface-2 text-ink rounded-card px-3.5 py-3 ${className}`}>
            {children}
        </div>
    );
};

export default Card;
