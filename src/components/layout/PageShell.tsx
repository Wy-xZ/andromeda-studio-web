import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useIsPresent, useMotionTemplate, useMotionValue, useScroll, useSpring } from 'framer-motion';
import {
  Search,
  User,
  Menu,
  X,
  ExternalLink,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { Footer } from './Footer';
import { CommandPalette } from './CommandPalette';
import { SmoothScrollProvider, scrollAppTo } from '@/components/motion/SmoothScrollProvider';
import { HalftoneBackdrop } from '@/components/motion/HalftoneBackdrop';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { IOS_EASE, IOS_SPRING_SNAPPY } from '@/components/motion/iosMotion';
import { setAppLanguage } from '@/i18n/config';
import { useAuth } from '@/app/providers';
import { env } from '@/lib/env';

function getRouteRank(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname === '/tools') return 1;
  if (pathname.startsWith('/tools/')) return 2;
  if (pathname.startsWith('/docs')) return 3;
  if (pathname.startsWith('/community')) return 4;
  if (pathname.startsWith('/account')) return 5;
  return 6;
}

const pageSlideVariants = {
  initial: (dir: number) => ({
    opacity: 0,
    x: dir * 48,
    scale: 0.992,
  }),
  animate: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.42, ease: IOS_EASE },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -36,
    scale: 0.992,
    transition: { duration: 0.24, ease: IOS_EASE },
  }),
};

function FrozenOutlet({ element }: { element: React.ReactNode }) {
  const isPresent = useIsPresent();
  const lastElementRef = useRef<React.ReactNode>(element);
  if (isPresent) {
    lastElementRef.current = element;
  }
  return <>{isPresent ? element : lastElementRef.current}</>;
}

export function PageShell() {
  const { t, i18n } = useTranslation();
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();

  const [scrolled, setScrolled] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  // Track navigation direction so pages slide left/right naturally like iOS
  const prevRankRef = useRef<number>(getRouteRank(location.pathname));
  const currentRank = getRouteRank(location.pathname);
  const direction = currentRank >= prevRankRef.current ? 1 : -1;

  useEffect(() => {
    prevRankRef.current = currentRank;
  }, [currentRank]);

  const lang: 'en' | 'es' = i18n.language.startsWith('es') ? 'es' : 'en';

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 30, restDelta: 0.001 });

  // Reactive mouse sheen inside the floating Liquid Glass dock
  const dockRawX = useMotionValue(0);
  const dockRawY = useMotionValue(0);
  const dockX = useSpring(dockRawX, { stiffness: 220, damping: 28 });
  const dockY = useSpring(dockRawY, { stiffness: 220, damping: 28 });
  const [dockHovered, setDockHovered] = useState(false);
  const dockGlow = useMotionTemplate`radial-gradient(220px circle at ${dockX}px ${dockY}px, rgba(168, 178, 255, 0.16), transparent 72%)`;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const navItems = [
    { to: '/', label: 'Home', end: true },
    { to: '/tools', label: t('nav.tools') },
    { to: '/docs', label: t('nav.docs') },
    { to: '/community', label: t('nav.community') },
  ];

  // Key by top-level route so switching doc sections doesn't slide the whole page
  const pageKey = location.pathname.startsWith('/docs') ? '/docs' : location.pathname;

  return (
    <div className="min-h-screen flex flex-col bg-midnight text-frost relative overflow-x-hidden">
      <SmoothScrollProvider />

      {/* Top hairline scroll progress indicator */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] z-50 origin-left pointer-events-none"
        style={{
          scaleX: smoothProgress,
          background: 'linear-gradient(90deg, rgba(159,164,255,0.45), #9fa4ff)',
        }}
      />

      {/* Reactive Halftone Dot Matrix + Soft Periwinkle Ambient Light */}
      <HalftoneBackdrop />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 quantix-ambient-glow"
      />

      {/* ============================================================
          PERSISTENT FLOATING CENTERED APPLE iOS LIQUID GLASS DOCK
         ============================================================ */}
      <header className="fixed top-4 left-0 right-0 z-40 px-4 pointer-events-none flex justify-center">
        <motion.div
          animate={{ scale: scrolled ? 0.975 : 1 }}
          transition={IOS_SPRING_SNAPPY}
          onMouseEnter={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            dockRawX.jump(x);
            dockRawY.jump(y);
            dockX.jump(x);
            dockY.jump(y);
            setDockHovered(true);
          }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            dockRawX.set(e.clientX - rect.left);
            dockRawY.set(e.clientY - rect.top);
          }}
          onMouseLeave={() => {
            setDockHovered(false);
            setHoveredNav(null);
          }}
          className={`pointer-events-auto relative rounded-full px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 sm:gap-2 transition-colors duration-300 ${
            scrolled ? 'ios-glass-dock ios-glass-dock-scrolled' : 'ios-glass-dock'
          }`}
        >
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-300"
            style={{ background: dockGlow, opacity: dockHovered ? 1 : 0 }}
          />

          <Link
            to="/"
            className="relative z-10 flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-full hover:bg-white/[0.06] transition-colors"
          >
            <motion.span
              whileHover={{ rotate: 20, scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              transition={IOS_SPRING_SNAPPY}
            >
              <BrandMark className="w-5 h-5 text-white" starColor="#9fa4ff" />
            </motion.span>
            <span className="wordmark text-[15px] text-white hidden sm:inline">Andromeda</span>
          </Link>

          <span className="relative z-10 hidden md:block w-px h-4 bg-white/[0.12]" />

          <nav
            aria-label="Main navigation"
            className="relative z-10 hidden md:flex items-center gap-0.5"
            onMouseLeave={() => setHoveredNav(null)}
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onMouseEnter={() => setHoveredNav(item.to)}
                className={({ isActive }) =>
                  `relative px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
                    isActive ? 'text-white' : 'text-mist/85 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="ios-dock-active"
                        transition={IOS_SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full bg-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_0_0_1px_rgba(255,255,255,0.1)]"
                      />
                    )}
                    {!isActive && hoveredNav === item.to && (
                      <motion.span
                        layoutId="ios-dock-hover"
                        transition={IOS_SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full bg-white/[0.06]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <span className="relative z-10 hidden md:block w-px h-4 bg-white/[0.12]" />

          <div className="relative z-10 flex items-center gap-1.5">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={IOS_SPRING_SNAPPY}
              onClick={() => setCmdOpen(true)}
              aria-label="Quick Search (Cmd+K)"
              className="h-8 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.11] text-mist hover:text-white flex items-center gap-1.5 text-[11.5px] transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <kbd className="hidden sm:inline font-mono text-[10px] text-fog">⌘K</kbd>
            </motion.button>

            <div className="inline-flex p-0.5 rounded-full bg-white/[0.05] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
              {(['en', 'es'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setAppLanguage(code)}
                  className={`relative px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                    lang === code ? 'text-white' : 'text-fog hover:text-mist'
                  }`}
                >
                  {lang === code && (
                    <motion.span
                      layoutId="ios-lang-pill"
                      transition={IOS_SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full bg-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]"
                    />
                  )}
                  <span className="relative z-10">{code}</span>
                </button>
              ))}
            </div>

            <div className="relative" ref={userMenuRef}>
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.93 }}
                transition={IOS_SPRING_SNAPPY}
                onClick={() => setUserMenuOpen((v) => !v)}
                className="h-8 px-3 rounded-full bg-white/[0.1] hover:bg-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] flex items-center gap-2 text-[12.5px] font-medium text-white transition-colors"
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-3.5 h-3.5 text-frost" />
                )}
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {user ? user.displayName : t('nav.account')}
                </span>
              </motion.button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: -8, filter: 'blur(10px)' }}
                    animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, scale: 0.92, y: -6, filter: 'blur(8px)' }}
                    transition={IOS_SPRING_SNAPPY}
                    className="absolute right-0 mt-3 w-56 ios-popover p-1.5 origin-top-right z-50"
                  >
                    <motion.button
                      type="button"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/account');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-[13px] text-frost hover:bg-white/[0.08] transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-blueprint" />
                      <span>{lang === 'es' ? 'Portal del Cliente' : 'Client Portal'}</span>
                    </motion.button>
                    <motion.a
                      whileHover={{ x: 3 }}
                      href={env.VITE_GUMROAD_STORE_URL}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-[12px] text-[13px] text-frost hover:bg-white/[0.08] transition-colors"
                    >
                      <span>Store</span>
                      <ExternalLink className="w-3.5 h-3.5 text-fog" />
                    </motion.a>
                    <motion.a
                      whileHover={{ x: 3 }}
                      href={env.VITE_DISCORD_INVITE_URL}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-[12px] text-[13px] text-frost hover:bg-white/[0.08] transition-colors"
                    >
                      <span>Discord</span>
                      <ExternalLink className="w-3.5 h-3.5 text-fog" />
                    </motion.a>
                    {user && (
                      <motion.button
                        type="button"
                        whileHover={{ x: 3 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setUserMenuOpen(false);
                          void signOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-[13px] text-ember hover:bg-white/[0.08] transition-colors border-t border-white/[0.06] mt-1 pt-2.5"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{t('account.signOut')}</span>
                      </motion.button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => setMobileMenu((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center text-white"
            >
              {mobileMenu ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </motion.button>
          </div>
        </motion.div>
      </header>

      {/* Mobile Floating iOS Glass Sheet */}
      <AnimatePresence>
        {mobileMenu && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenu(false)}
            className="md:hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-md pt-20 px-4"
          >
            <motion.nav
              initial={{ opacity: 0, y: -14, scale: 0.95, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, scale: 0.96, filter: 'blur(6px)' }}
              transition={IOS_SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
              className="ios-popover p-2.5 flex flex-col gap-1 max-w-sm mx-auto"
            >
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenu(false)}
                  className={({ isActive }) =>
                    `px-4 py-3 rounded-[12px] text-[15px] font-medium transition-colors ${
                      isActive ? 'bg-white/[0.12] text-white' : 'text-mist hover:bg-white/[0.06]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <a
                href={env.VITE_GUMROAD_STORE_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileMenu(false)}
                className="px-4 py-3 rounded-[12px] text-[15px] font-medium text-mist hover:bg-white/[0.06] flex items-center justify-between"
              >
                <span>Store</span>
                <ExternalLink className="w-4 h-4 text-fog" />
              </a>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Directional iOS Page Slide Transition (Dock never unmounts!) */}
      <div className="relative z-10 flex-1 pt-24 md:pt-28">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="min-h-[60vh] flex items-center justify-center font-mono text-xs text-fog">
                ANDROMEDA…
              </div>
            }
          >
            <AnimatePresence
              mode="wait"
              custom={direction}
              onExitComplete={() => scrollAppTo(0, true)}
            >
              <motion.main
                key={pageKey}
                custom={direction}
                variants={pageSlideVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <FrozenOutlet element={outlet} />
              </motion.main>
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </div>

      <Footer />
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
