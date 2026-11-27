import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AssetImage } from '@/components';
import { ROUTES } from '@/config/routes';
import { SETTINGS_ASSETS } from '@/data';

const REDIRECT_SECONDS = 5;

/**
 * Fullscreen purple-coral splash screen mirroring /splash.php?type=customer.
 * Plays the recovered brand splash video when available locally and redirects
 * to Store Selection on video end or 5-second timeout.
 */
export function SplashPage() {
  const navigate = useNavigate();
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);
  const [videoFailed, setVideoFailed] = useState(false);

  const splashVideoPath = SETTINGS_ASSETS.splashVideo.localPath;
  const showVideo = Boolean(splashVideoPath) && !videoFailed;

  useEffect(() => {
    document.title = 'Welcome - CHOCOCANDY';

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    const timer = window.setTimeout(() => {
      navigate(ROUTES.SELECT_STORE, { replace: true });
    }, REDIRECT_SECONDS * 1000);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [navigate]);

  return (
    <div className="splash-page-bg">
      {showVideo && splashVideoPath ? (
        <section className="splash-video-shell" aria-label="CHOCOCANDY Welcome Splash">
          <div className="video-container splash-video-container">
            <video
              className="splash-video"
              src={splashVideoPath}
              autoPlay
              muted
              playsInline
              onEnded={() => navigate(ROUTES.SELECT_STORE, { replace: true })}
              onError={() => setVideoFailed(true)}
            />
          </div>

          <div className="splash-video-actions">
            <Link to={ROUTES.SELECT_STORE} className="btn events-book-btn">
              <i className="fas fa-store" aria-hidden="true" />
              <span>Select Store ({secondsLeft}s)</span>
            </Link>
            <Link to={ROUTES.HOME} className="auth-back-home">
              Skip to Storefront
            </Link>
          </div>
        </section>
      ) : (
        <section className="splash-card" aria-label="CHOCOCANDY Welcome Splash">
          <div className="splash-logo-stage">
            <AssetImage
              localPath="/assets/images/settings/6a807bb094288.png"
              alt="CHOCOCANDY Brand Logo"
              className="splash-logo-img"
              loading="eager"
              fallbackLabel="CHOCOCANDY"
              fallbackIconClass="fas fa-gift"
            />

            <h1 style={{
              margin: 0,
              color: 'var(--brand-purple)',
              fontFamily: 'var(--font-family-display)',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'baseline',
              gap: '0.45rem',
            }}>
              <span>CHOCOCANDY</span>
              <span style={{ fontFamily: 'var(--font-family-kannada)', fontSize: '0.88em', fontWeight: 700 }}>
                ದಾವಣಗೆರೆ
              </span>
            </h1>
            <p style={{ margin: 0, color: 'var(--gray-700)', fontWeight: 600 }}>
              Buy it. Decor it. Celebrate it.
            </p>
          </div>

          <p style={{ margin: 0, fontSize: 'var(--font-size-xs)', color: 'var(--gray-600)' }}>
            Redirecting to Store Selection in <strong>{secondsLeft}s</strong>...
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center' }}>
            <Link to={ROUTES.SELECT_STORE} className="btn btn-brand-gradient">
              <i className="fas fa-store" aria-hidden="true" />
              <span>Select Store Now</span>
            </Link>
            <Link to={ROUTES.HOME} className="btn btn-outline-primary">
              Skip to Storefront
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
