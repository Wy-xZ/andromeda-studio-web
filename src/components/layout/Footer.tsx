import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { env } from '@/lib/env';
import { BrandMark } from './BrandMark';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="relative z-10 mt-16 border-t border-white/[0.06]">
      <div className="max-w-[1140px] mx-auto px-5 py-9 flex flex-col sm:flex-row items-center justify-between gap-5 text-[12.5px] text-fog">
        <div className="flex items-center gap-2.5 text-frost">
          <BrandMark className="w-4 h-4" starColor="#9fa4ff" />
          <span className="wordmark text-[14px]">Andromeda Studio</span>
          <span className="text-fog/70 ml-1">· © 2026</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-medium">
          <Link to="/tools" className="hover:text-white transition-colors">
            {t('nav.tools')}
          </Link>
          <Link to="/docs" className="hover:text-white transition-colors">
            {t('nav.docs')}
          </Link>
          <Link to="/legal/terms" className="hover:text-white transition-colors">
            {t('footer.terms')}
          </Link>
          <Link to="/legal/privacy" className="hover:text-white transition-colors">
            {t('footer.privacy')}
          </Link>
          <Link to="/legal/refunds" className="hover:text-white transition-colors">
            {t('footer.refunds')}
          </Link>
          <a
            href={env.VITE_GUMROAD_STORE_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Store ↗
          </a>
          <a
            href={env.VITE_DISCORD_INVITE_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            Discord ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
