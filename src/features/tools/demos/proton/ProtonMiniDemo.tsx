import { useRef, useState } from 'react';
import { Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type ProtonDemoTab = '3d' | 'camera' | 'curves' | 'batch';

export default function ProtonMiniDemo({
  onInteract,
}: {
  initialTab?: ProtonDemoTab;
  onInteract?: () => void;
}) {
  const { i18n } = useTranslation();
  const isEs = i18n.language.startsWith('es');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const handleResetDemo = () => {
    onInteract?.();
    setReloadKey((k) => k + 1);
  };

  return (
    <div
      className={`deep-glass-card overflow-hidden transition-all duration-300 ${
        expanded ? 'fixed inset-4 z-50 flex flex-col' : 'relative max-w-[920px] mx-auto'
      }`}
      onPointerDown={() => onInteract?.()}
    >
      {/* Top Bar */}
      <div
        className="px-4 md:px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0"
        style={{
          background: 'rgba(186, 214, 247, 0.03)',
          boxShadow: 'inset 0 -1px 0 rgba(186, 215, 247, 0.12)',
        }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
          </div>
          <span className="font-mono text-[11px] tracking-[0.1em] uppercase text-mist">
            {isEs
              ? 'PROTON · DEMO REAL INTERACTIVA (MOTOR 3D + CURVAS + PRESETS)'
              : 'PROTON · LIVE PLUGIN SANDBOX (3D ENGINE + CURVES + PRESETS)'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDemo}
            className="btn-pill-outline !px-3 !py-1.5 !text-[12px]"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>{isEs ? 'Reiniciar' : 'Reset'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="btn-pill-ghost !px-3 !py-1.5 !text-[12px]"
          >
            {expanded ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>{isEs ? 'Salir' : 'Exit'}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>{isEs ? 'Expandir' : 'Expand'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Real Proton CEP Plugin Embedded */}
      <div className={expanded ? 'flex-1 min-h-0 bg-[#090a0d]' : 'h-[650px] md:h-[700px] bg-[#090a0d]'}>
        <iframe
          key={reloadKey}
          ref={iframeRef}
          src="/proton-demo/index.html"
          title="Proton Interactive Plugin Demo"
          className="w-full h-full border-0 block"
          allow="clipboard-write"
        />
      </div>
    </div>
  );
}
