import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, ExternalLink } from 'lucide-react';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { MagneticWrap, MotionReveal } from '@/components/motion/MagneticButton';
import { AuroraBeams } from '@/components/motion/AuroraBeams';
import { scrollAppTo } from '@/components/motion/SmoothScrollProvider';
import {
  IconAutoDof,
  IconBezier,
  IconCloudSync,
  IconDualRig,
  IconLayouts3D,
  IconViewport3D,
} from '@/components/icons/ProtonIcons';
import { IOS_EASE } from '@/components/motion/iosMotion';
import { env } from '@/lib/env';

export function HomePage() {
  const { i18n } = useTranslation();
  const isEs = i18n.language.startsWith('es');

  // 100% real technical specifications directly from Proton's codebase & Gumroad
  const protonSpecs = [
    {
      icon: <IconViewport3D className="w-4 h-4 text-periwinkle" />,
      title: 'Viewport 3D',
      detail: isEs
        ? 'Vistas 3D, POV, TOP y SIDE en vivo con soporte .obj, .glb y .gltf.'
        : 'Live 3D, POV, TOP & SIDE views with .obj, .glb & .gltf support.',
    },
    {
      icon: <IconDualRig className="w-4 h-4 text-periwinkle" />,
      title: isEs ? 'Cámara Dual-Rig' : 'Dual-Rig Camera',
      detail: isEs
        ? 'Nulos Pos/POI sin gimbal lock, multi-cámara, Bake Rig y Shake.'
        : 'Zero-gimbal Pos/POI nulls, multi-cam, Bake Rig & Shake.',
    },
    {
      icon: <IconAutoDof className="w-4 h-4 text-periwinkle" />,
      title: isEs ? 'Auto-DOF y Rack Focus' : 'Auto-DOF & Rack Focus',
      detail: isEs
        ? 'Enfoque vinculado al POI, Auto-Frame por % y Rack Focus A → B.'
        : 'POI-linked focus, Fill % Auto-Frame and A → B Rack Focus.',
    },
    {
      icon: <IconBezier className="w-4 h-4 text-periwinkle" />,
      title: isEs ? 'Curvas Cubic-Bezier' : 'Cubic-Bezier Curves',
      detail: isEs
        ? 'Editor visual HiDPI y 6 rutas 3D: 360°, ∞, Tunnel, Spiral, Sway y Vertigo.'
        : 'HiDPI curve editor & 6 3D paths: 360°, ∞, Tunnel, Spiral, Sway & Vertigo.',
    },
    {
      icon: <IconLayouts3D className="w-4 h-4 text-periwinkle" />,
      title: isEs ? 'Layouts 3D y Luces' : '3D Layouts & Lights',
      detail: isEs
        ? 'Nulos centroides, Multiplano real, Grid/Arc/Sphere y 8 rigs de luz.'
        : 'Centroid nulls, true Multiplane, Grid/Arc/Sphere & 8 light rigs.',
    },
    {
      icon: <IconCloudSync className="w-4 h-4 text-periwinkle" />,
      title: isEs ? 'Presets y Flujo AE' : 'Presets & AE Workflow',
      detail: isEs
        ? '24 presets de cámara, miniaturas GIF, limpieza AE y Cloud Sync.'
        : '24 camera presets, GIF previews, AE cleanup & Cloud Sync.',
    },
  ];

  // Real connected ecosystem blocks (After Effects <-> Portal <-> Discord Bot <-> Gumroad)
  const ecosystemNodes = [
    {
      to: '/tools',
      icon: <IconViewport3D className="w-5 h-5 text-frost" />,
      title: 'After Effects CEP',
      desc: isEs
        ? 'Extensión .zxp firmada para Windows y macOS (EN/ES).'
        : 'Signed .zxp extension for Windows & macOS (EN/ES).',
      cta: isEs ? 'Explorar Tools' : 'Explore Tools',
    },
    {
      to: '/account',
      icon: <IconDualRig className="w-5 h-5 text-frost" />,
      title: 'Client Portal',
      desc: isEs
        ? 'Gestiona tus PCs vinculados y exporta presets .proton.json.'
        : 'Manage linked PCs and export .proton.json presets.',
      cta: isEs ? 'Abrir portal' : 'Open portal',
    },
    {
      to: '/community',
      icon: <IconCloudSync className="w-5 h-5 text-frost" />,
      title: 'Discord & Bot',
      desc: isEs
        ? 'Comandos /activar, /dispositivos, /mis-presets y soporte directo.'
        : 'Commands /activar, /dispositivos, /mis-presets & direct support.',
      cta: isEs ? 'Ir a comunidad' : 'Visit community',
    },
  ];

  return (
    <div className="max-w-[1120px] mx-auto px-5 pb-20 space-y-24">
      {/* 1. HERO — Full-viewport entrance with interactive WebGL Aurora Beams */}
      <section className="relative min-h-[calc(100svh-92px)] flex flex-col items-center justify-center text-center space-y-7 py-10">
        <AuroraBeams className="absolute -top-28 bottom-0 left-1/2 -translate-x-1/2 w-screen z-0" />

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease: IOS_EASE }}
          className="relative z-10 flex items-center justify-center"
        >
          <img
            src="/andromeda-logo.svg"
            alt="Andromeda Studio"
            className="w-14 h-14 md:w-16 md:h-16 object-contain drop-shadow-[0_0_24px_rgba(159,164,255,0.32)]"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.7, delay: 0.05, ease: IOS_EASE }}
          className="relative z-10 space-y-4"
        >
          <h1 className="font-display text-[56px] sm:text-[80px] md:text-[98px] leading-[0.98] tracking-[-0.02em]">
            <span className="text-white">Andromeda</span>{' '}
            <span className="text-fog">Studio</span>
          </h1>

          <p className="text-[16px] md:text-[18px] text-mist/80 max-w-[540px] mx-auto leading-relaxed">
            {isEs
              ? 'Herramientas nativas y visuales diseñadas para motion designers en Adobe After Effects.'
              : 'Native, visual extensions engineered for motion designers working in Adobe After Effects.'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.14, ease: IOS_EASE }}
          className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-2"
        >
          <MagneticWrap>
            <Link to="/tools" className="btn-violet-cta">
              {isEs ? 'Explorar Tools' : 'Explore Tools'}
              <ArrowRight className="w-4 h-4 stroke-[1.6]" />
            </Link>
          </MagneticWrap>
          <MagneticWrap>
            <a
              href={env.VITE_GUMROAD_STORE_URL}
              target="_blank"
              rel="noreferrer"
              className="btn-pill-ghost"
            >
              {isEs ? 'Ir a la Store' : 'Visit Store'}
              <ExternalLink className="w-3.5 h-3.5 stroke-[1.6]" />
            </a>
          </MagneticWrap>
        </motion.div>

        <motion.button
          type="button"
          onClick={() => scrollAppTo('#home-featured', false)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          whileHover={{ opacity: 1, y: 2 }}
          transition={{ duration: 0.6, delay: 0.3, ease: IOS_EASE }}
          aria-label={isEs ? 'Explorar contenido' : 'Scroll to explore'}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 p-2 text-fog hover:text-white transition-colors"
        >
          <ArrowDown className="w-4 h-4 animate-bounce" />
        </motion.button>
      </section>

      <div id="home-featured" className="specular-divider scroll-mt-24" />

      {/* 2. COMPACT FEATURED RELEASE: PROTON */}
      <MotionReveal className="max-w-[780px] mx-auto">
        <SpotlightCard deep className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Link
              to="/tools/proton"
              className="w-[210px] h-[210px] sm:w-[228px] sm:h-[228px] shrink-0 rounded-[16px] overflow-hidden bg-black/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.08)] flex items-center justify-center"
            >
              <img
                src="/proton-miniatura.png"
                alt="Proton — 3D Camera & Stage Workflow for After Effects"
                className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-500 ease-out"
              />
            </Link>

            <div className="flex-1 min-w-0 space-y-3.5 text-center sm:text-left">
              <p className="text-[12.5px] font-medium text-mist/70">
                {isEs
                  ? 'After Effects CC 2018–2026+ · Desde $9 USD'
                  : 'After Effects CC 2018–2026+ · From $9 USD'}
              </p>

              <h2 className="font-display text-[40px] md:text-[48px] text-white leading-none">
                Proton
              </h2>

              <p className="text-[14px] text-mist/85 leading-relaxed">
                {isEs
                  ? 'Cámara 3D en tiempo real, staging multiplano, enfoque óptico y Cloud Sync con Discord.'
                  : 'Real-time 3D camera staging, optical Auto-DOF, cubic-bezier curves and Discord Cloud Sync.'}
              </p>

              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <MagneticWrap>
                  <Link to="/tools/proton" className="btn-pill-ghost !py-2 !px-4 !text-[13px]">
                    {isEs ? 'Demo y Detalles' : 'Demo & Details'}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </MagneticWrap>
                <MagneticWrap>
                  <a
                    href={env.VITE_GUMROAD_PROTON_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-violet-cta !py-2 !px-4 !text-[13px]"
                  >
                    {isEs ? 'Adquirir' : 'Get Proton'}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </MagneticWrap>
              </div>
            </div>
          </div>
        </SpotlightCard>
      </MotionReveal>

      {/* 3. REAL ARCHITECTURE INSIDE AFTER EFFECTS */}
      <section className="space-y-8">
        <MotionReveal className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-[34px] md:text-[44px] text-white leading-tight">
              {isEs ? 'Qué incluye' : 'What’s inside'}{' '}
              <span className="text-fog">Proton</span>
            </h2>
            <p className="text-[14px] text-fog">
              {isEs
                ? 'Flujo no destructivo agrupado en Undo Groups nativos de After Effects.'
                : 'Non-destructive workflow grouped in native After Effects Undo Groups.'}
            </p>
          </div>

          <Link to="/tools/proton#mini-demo" className="btn-pill-outline !text-[12.5px]">
            {isEs ? 'Abrir Demo Real' : 'Open Live Demo'} →
          </Link>
        </MotionReveal>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {protonSpecs.map((spec, idx) => (
            <MotionReveal key={spec.title} delay={idx * 0.05}>
              <SpotlightCard className="p-5 h-full space-y-2.5">
                <div className="w-8 h-8 rounded-[10px] bg-white/[0.05] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] flex items-center justify-center">
                  {spec.icon}
                </div>
                <h3 className="font-display text-[21px] text-white leading-tight">{spec.title}</h3>
                <p className="text-[13px] text-fog leading-snug">{spec.detail}</p>
              </SpotlightCard>
            </MotionReveal>
          ))}
        </div>
      </section>

      <div className="specular-divider" />

      {/* 4. REAL CONNECTED ECOSYSTEM */}
      <section className="space-y-7">
        <MotionReveal className="space-y-1.5">
          <h2 className="font-display text-[34px] md:text-[44px] text-white leading-tight">
            {isEs ? 'Ecosistema' : 'Connected'}{' '}
            <span className="text-fog">{isEs ? 'Andromeda' : 'Ecosystem'}</span>
          </h2>
          <p className="text-[14px] text-fog">
            {isEs
              ? 'Gumroad, After Effects y Discord sincronizados.'
              : 'Gumroad, After Effects & Discord in sync.'}
          </p>
        </MotionReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {ecosystemNodes.map((item, idx) => (
            <MotionReveal key={item.to} delay={idx * 0.08}>
              <Link to={item.to} className="block h-full">
                <SpotlightCard deep className="p-6 h-full flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="icon-tile">{item.icon}</div>
                    <div className="space-y-1.5">
                      <h3 className="font-display text-[24px] text-white leading-tight">
                        {item.title}
                      </h3>
                      <p className="text-[13.5px] text-fog leading-snug">{item.desc}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-frost group-hover:text-white transition-colors">
                    {item.cta}
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </SpotlightCard>
              </Link>
            </MotionReveal>
          ))}
        </div>
      </section>
    </div>
  );
}
