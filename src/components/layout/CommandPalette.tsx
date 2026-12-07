import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Home,
  Wrench,
  Sparkles,
  BookOpen,
  Users,
  User,
  ExternalLink,
  Globe,
} from 'lucide-react';
import { env } from '@/lib/env';
import { setAppLanguage } from '@/i18n/config';
import { useTranslation } from 'react-i18next';
import { IOS_SPRING_SNAPPY } from '@/components/motion/iosMotion';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isEs = i18n.language.startsWith('es');
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIdx(0);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(
    () => [
      {
        id: 'home',
        label: isEs ? 'Ir al Inicio' : 'Go to Home',
        hint: '/',
        icon: <Home className="w-4 h-4 stroke-[1.6]" />,
        action: () => navigate('/'),
      },
      {
        id: 'tools',
        label: isEs ? 'Herramientas (Tools)' : 'Tools',
        hint: '/tools',
        icon: <Wrench className="w-4 h-4 stroke-[1.6]" />,
        action: () => navigate('/tools'),
      },
      {
        id: 'proton',
        label: 'Proton — After Effects Extension',
        hint: '/tools/proton',
        icon: <Sparkles className="w-4 h-4 stroke-[1.6]" />,
        action: () => navigate('/tools/proton'),
      },
      {
        id: 'store',
        label: isEs ? 'Ir a la Store (Gumroad)' : 'Visit Gumroad Store',
        hint: 'andromedafx.gumroad.com',
        icon: <ExternalLink className="w-4 h-4 stroke-[1.6]" />,
        action: () => window.open(env.VITE_GUMROAD_STORE_URL, '_blank', 'noopener,noreferrer'),
      },
      {
        id: 'docs',
        label: isEs ? 'Documentación e Instalación .zxp' : 'Documentation & .zxp Install',
        hint: '/docs',
        icon: <BookOpen className="w-4 h-4 stroke-[1.6]" />,
        action: () => navigate('/docs'),
      },
      {
        id: 'community',
        label: isEs ? 'Comunidad y Presets' : 'Community & Presets',
        hint: '/community',
        icon: <Users className="w-4 h-4 stroke-[1.6]" />,
        action: () => navigate('/community'),
      },
      {
        id: 'account',
        label: isEs ? 'Portal del Cliente (Licencias y Equipos)' : 'Client Portal (Licenses & Seats)',
        hint: '/account',
        icon: <User className="w-4 h-4 stroke-[1.6]" />,
        action: () => navigate('/account'),
      },
      {
        id: 'lang',
        label: isEs ? 'Cambiar idioma a Inglés (EN)' : 'Switch language to Spanish (ES)',
        hint: 'i18n',
        icon: <Globe className="w-4 h-4 stroke-[1.6]" />,
        action: () => setAppLanguage(isEs ? 'en' : 'es'),
      },
      {
        id: 'discord',
        label: isEs ? 'Abrir Servidor de Discord' : 'Join Discord Server',
        hint: 'External',
        icon: <ExternalLink className="w-4 h-4 stroke-[1.6]" />,
        action: () => window.open(env.VITE_DISCORD_INVITE_URL, '_blank', 'noopener,noreferrer'),
      },
    ],
    [isEs, navigate],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onNavKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && filtered[selectedIdx]) {
        e.preventDefault();
        filtered[selectedIdx].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onNavKey);
    return () => window.removeEventListener('keydown', onNavKey);
  }, [open, filtered, selectedIdx, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: -14, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.94, y: -10, filter: 'blur(6px)' }}
            transition={IOS_SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] ios-popover overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
              <Search className="w-4 h-4 text-fog shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isEs ? 'Buscar herramientas, demo, docs…' : 'Search tools, demo, docs…'}
                className="w-full bg-transparent text-[14px] text-white placeholder:text-fog/70 focus:outline-none"
              />
              <kbd className="px-2 py-0.5 rounded-[6px] bg-white/[0.07] font-mono text-[10px] text-fog">
                ESC
              </kbd>
            </div>

            <div className="p-2 max-h-[340px] overflow-y-auto space-y-0.5">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-fog">No matches found</p>
              ) : (
                filtered.map((item, idx) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileHover={{ x: 4 }}
                    whileTap={{ scale: 0.975 }}
                    transition={IOS_SPRING_SNAPPY}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[12px] text-left text-[13.5px] transition-colors ${
                      idx === selectedIdx
                        ? 'bg-white/[0.1] text-white'
                        : 'text-frost hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="text-mist">{item.icon}</span>
                      <span className="font-medium">{item.label}</span>
                    </span>
                    <span className="font-mono text-[11px] text-fog">{item.hint}</span>
                  </motion.button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
