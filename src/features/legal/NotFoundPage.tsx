import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="max-w-xl mx-auto px-6 py-28 text-center space-y-5">
        <p className="font-mono text-xs tracking-[0.18em] text-brick">404</p>
        <h1 className="font-editorial text-5xl md:text-6xl">{t('common.notFoundTitle')}</h1>
        <p className="text-[15px] text-ink/75">{t('common.notFoundSub')}</p>
        <div className="pt-3 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-pill-ghost">
            {t('common.backHome')}
          </Link>
          <Link to="/docs" className="btn-pill-outline">
            {t('common.openDocs')}
          </Link>
        </div>
    </div>
  );
}
