import { useEffect, useRef } from 'react';

type ParticleShape = 'circle' | 'rectangle' | 'ribbon' | 'star' | 'balloon';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: ParticleShape;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  gravity: number;
  wind: number;
  oscillation: number;
  oscillationSpeed: number;
}

const CONFETTI_COLORS = [
  '#FFD54F',
  '#FF9800',
  '#FF4081',
  '#9C27B0',
  '#42A5F5',
  '#4CAF50',
  '#FFFFFF',
] as const;

const CONFETTI_SHAPES: readonly ParticleShape[] = [
  'circle',
  'rectangle',
  'ribbon',
  'star',
  'balloon',
];

function createParticle(x: number, y: number): ConfettiParticle {
  const shape = CONFETTI_SHAPES[Math.floor(Math.random() * CONFETTI_SHAPES.length)];
  const color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
  return {
    x,
    y,
    vx: (Math.random() - 0.5) * 10,
    vy: Math.random() * -8 - 2,
    size: Math.random() * 8 + 4,
    color,
    shape,
    rotation: Math.random() * 360,
    rotationSpeed: (Math.random() - 0.5) * 3,
    opacity: 1,
    gravity: 0.25 + Math.random() * 0.1,
    wind: (Math.random() - 0.5) * 0.5,
    oscillation: Math.random() * Math.PI * 2,
    oscillationSpeed: Math.random() * 0.02 + 0.01,
  };
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i += 1) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: ConfettiParticle): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((p.rotation * Math.PI) / 180);
  ctx.globalAlpha = p.opacity;
  ctx.fillStyle = p.color;

  switch (p.shape) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rectangle':
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      break;
    case 'ribbon':
      ctx.beginPath();
      ctx.moveTo(-p.size / 2, 0);
      ctx.lineTo(0, -p.size / 3);
      ctx.lineTo(p.size / 2, 0);
      ctx.lineTo(0, p.size / 3);
      ctx.closePath();
      ctx.fill();
      break;
    case 'star':
      drawStar(ctx, 0, 0, 5, p.size / 2, p.size / 4);
      break;
    case 'balloon':
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size / 3, p.size / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-0.5, p.size / 2, 1, p.size / 4);
      break;
  }

  ctx.restore();
}

interface ConfettiOverlayProps {
  readonly isOpen: boolean;
  readonly heading?: string;
  readonly subheading?: string;
  readonly durationMs?: number;
  readonly showCard?: boolean;
  readonly primaryActionLabel?: string;
  readonly onPrimaryAction?: () => void;
  readonly secondaryActionLabel?: string;
  readonly onSecondaryAction?: () => void;
  readonly onClose: () => void;
}

/**
 * Celebration confetti canvas + optional success overlay card derived from
 * DecorConfetti (assets/js/confetti.js) and assets/css/confetti.css.
 */
export function ConfettiOverlay({
  isOpen,
  heading = 'Celebration Ready!',
  subheading = 'Your CHOCOCANDY action succeeded.',
  durationMs = 2000,
  showCard = true,
  primaryActionLabel = 'Continue',
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  onClose,
}: ConfettiOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const isMobile = window.innerWidth < 768;
    const count = isMobile ? 80 : 150;
    const particles: ConfettiParticle[] = [];

    for (let i = 0; i < count * 0.4; i += 1) {
      particles.push(createParticle(canvas.width / 2, -20));
    }
    for (let i = 0; i < count * 0.3; i += 1) {
      particles.push(createParticle(canvas.width * 0.15, -20));
    }
    for (let i = 0; i < count * 0.3; i += 1) {
      particles.push(createParticle(canvas.width * 0.85, -20));
    }

    let animationId = 0;
    let active = true;

    const tick = () => {
      if (!active) {
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.vy += p.gravity;
        p.vx += p.wind + Math.sin(p.oscillation) * 0.5;
        p.oscillation += p.oscillationSpeed;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        if (p.y > canvas.height * 0.8) {
          p.opacity -= 0.02;
        }
        if (p.opacity <= 0) {
          particles.splice(i, 1);
          continue;
        }
        drawParticle(ctx, p);
      }

      if (particles.length > 0) {
        animationId = window.requestAnimationFrame(tick);
      }
    };

    animationId = window.requestAnimationFrame(tick);
    const stopTimer = window.setTimeout(() => {
      active = false;
      window.cancelAnimationFrame(animationId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }, durationMs);

    return () => {
      active = false;
      window.cancelAnimationFrame(animationId);
      window.clearTimeout(stopTimer);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen, durationMs]);

  useEffect(() => {
    if (!isOpen || !showCard) {
      return undefined;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, showCard, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <canvas ref={canvasRef} className="confetti-canvas-layer" aria-hidden="true" />
      {showCard ? (
        <div
          className="confetti-success-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confetti-success-heading"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onClose();
            }
          }}
        >
          <div className="confetti-success-card">
            <button
              type="button"
              className="confetti-close-btn"
              aria-label="Close celebration overlay"
              onClick={onClose}
            >
              <i className="fas fa-times" aria-hidden="true" />
            </button>

            <div className="confetti-checkmark" aria-hidden="true">
              <svg viewBox="0 0 52 52">
                <path d="M14 27l8 8 16-16" />
              </svg>
            </div>

            <h2 id="confetti-success-heading" className="confetti-success-heading">
              {heading}
            </h2>
            <p className="confetti-success-subheading">{subheading}</p>

            <div className="confetti-success-buttons">
              <button
                type="button"
                className="confetti-success-primary-btn"
                onClick={onPrimaryAction ?? onClose}
              >
                {primaryActionLabel}
              </button>

              {secondaryActionLabel && onSecondaryAction ? (
                <button
                  type="button"
                  className="confetti-success-secondary-btn"
                  onClick={onSecondaryAction}
                >
                  {secondaryActionLabel}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
