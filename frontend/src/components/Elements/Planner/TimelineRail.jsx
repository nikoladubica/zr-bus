const dotted = { width: 0, borderLeft: '3px dotted var(--ink-3)', borderRadius: 0 };

const Seg = ({ top, bottom, color, walk }) => (
    <span
        className="absolute left-1/2 -translate-x-1/2 w-[7px] rounded"
        style={{ top, bottom, ...(walk ? dotted : { background: color }) }}
    />
);

const TimelineRail = ({ node, color = 'var(--ink)', above, aboveWalk = false, below, belowWalk = false, line, lineWalk = false }) => {
    const nodeClass =
        node === 'me'
            ? 'bg-accent border-[3px] border-surface ring-2 ring-accent'
            : node === 'dest'
              ? 'rounded-[3px] rotate-45 scale-[0.85] bg-ink border-4 border-ink'
              : 'bg-surface border-4';

    return (
        <div className="relative flex justify-center">
            {line !== undefined && <Seg top={0} bottom={0} color={line} walk={lineWalk} />}
            {above !== undefined && <Seg top={0} bottom="calc(100% - 10px)" color={above} walk={aboveWalk} />}
            {below !== undefined && <Seg top={10} bottom={0} color={below} walk={belowWalk} />}
            {node && (
                <i
                    className={`relative z-[1] w-[18px] h-[18px] mt-px box-border flex-none rounded-full ${nodeClass}`}
                    style={node === 'stop' || node === 'start' ? { borderColor: color } : undefined}
                />
            )}
        </div>
    );
};

export default TimelineRail;
