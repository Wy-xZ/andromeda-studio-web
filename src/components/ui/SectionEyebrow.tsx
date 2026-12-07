export function SectionEyebrow({
  label,
  align = 'center',
}: {
  label: string;
  align?: 'center' | 'left';
}) {
  if (align === 'left') {
    return (
      <div className="inline-flex items-center gap-3">
        <span
          className="font-mono text-[13px] md:text-[15px] font-normal tracking-[0.1em] uppercase text-mist"
          style={{ fontFeatureSettings: '"tnum" on' }}
        >
          {label}
        </span>
        <span
          className="h-px w-16"
          style={{
            background:
              'linear-gradient(90deg, rgba(186,215,247,0.18) 0%, transparent 100%)',
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-4 w-full max-w-xl mx-auto">
      <span
        className="h-px flex-1"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(186,215,247,0.14) 100%)',
        }}
      />
      <span
        className="font-mono text-[13px] md:text-[15px] font-normal tracking-[0.1em] uppercase text-mist whitespace-nowrap"
        style={{ fontFeatureSettings: '"tnum" on' }}
      >
        {label}
      </span>
      <span
        className="h-px flex-1"
        style={{
          background:
            'linear-gradient(90deg, rgba(186,215,247,0.14) 0%, transparent 100%)',
        }}
      />
    </div>
  );
}
