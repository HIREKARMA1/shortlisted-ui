'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { isSeasonalHeroLocalDateActive } from '@/lib/home/content';
import { TERMS_URL } from '@/lib/legal-links';
import { useHome, type BatchInfo, type PaymentConfig } from './HomeProvider';
import styles from './NewYearGiftPopup.module.css';

const GIFT_DELAY_MS = 2000;
const REVEAL_DELAY_MS = 1000;
const FIREWORK_COLORS = ['#fec40d', '#ffe27a', '#f58020', '#ffffff', '#00a2e5', '#d64246'];
const HEADER_CONFETTI = [
  ['8%', '#fec40d', '0s'],
  ['22%', '#fff', '1.2s'],
  ['36%', '#f58020', '.6s'],
  ['50%', '#00a2e5', '2.4s'],
  ['63%', '#fec40d', '1.8s'],
  ['77%', '#fff', '.3s'],
  ['90%', '#f58020', '3s'],
  ['44%', '#ffe27a', '3.8s'],
] as const;
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Stage = 'closed' | 'gift' | 'card';
type Spark = { x: number; y: number; px: number; py: number; vx: number; vy: number; l: number; c: string };

function formatRupees(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`;
}

function getOffer(batch: BatchInfo | null, paymentConfig: PaymentConfig | null) {
  // Batch-specific values take priority; public payment config fills omitted fields (same as /subscribe).
  const amount = batch?.subscription_amount_inr ?? paymentConfig?.amount_inr;
  const regularAmount = batch?.regular_amount_inr ?? paymentConfig?.regular_amount_inr;
  const offerActive = batch?.offer_active ?? paymentConfig?.offer_active;
  if (!offerActive || amount == null || regularAmount == null || regularAmount <= amount) return null;
  // Split-fee enrollment: `amount` is paid now, the rest of the program fee after placement.
  const remaining = regularAmount - amount;
  // Only label the split as 50% when it really is an even split.
  return { amount, regularAmount, remaining, evenSplit: amount === remaining };
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 3l10 10M13 3L3 13" />
    </svg>
  );
}

export function NewYearGiftPopup() {
  const { batch, batchLoading, paymentConfig, ready, hideTrialPromos, subscribeHref } = useHome();
  const offer = getOffer(batch, paymentConfig);
  const offerReady = Boolean(offer);

  const [mounted, setMounted] = useState(false);
  const [delayElapsed, setDelayElapsed] = useState(false);
  const [stage, setStage] = useState<Stage>('closed');
  const [overlayOn, setOverlayOn] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);

  const stageRef = useRef<Stage>('closed');
  const hasOpenedRef = useRef(false);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const prevOverflowRef = useRef('');
  const overlayRef = useRef<HTMLDivElement>(null);
  const giftStageRef = useRef<HTMLElement>(null);
  const giftCloseRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const giftRef = useRef<HTMLButtonElement>(null);
  const unwrapRef = useRef<HTMLButtonElement>(null);
  const claimRef = useRef<HTMLAnchorElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sparksRef = useRef<Spark[]>([]);
  const frameRef = useRef<number | null>(null);
  const overlayFrameRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const timer = window.setTimeout(() => setDelayElapsed(true), GIFT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [mounted]);

  const loop = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      frameRef.current = null;
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sparksRef.current = sparksRef.current.filter((p) => p.l > 0);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    sparksRef.current.forEach((p) => {
      p.px = p.x;
      p.py = p.y;
      p.vy += 0.07;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.l -= 0.013;
      ctx.globalAlpha = Math.max(p.l, 0);
      ctx.strokeStyle = p.c;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });
    if (sparksRef.current.length) {
      frameRef.current = window.requestAnimationFrame(loop);
    } else {
      frameRef.current = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const burst = useCallback(
    (x: number, y: number, n: number) => {
      if (prefersReducedMotion()) return;
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * 6.283;
        const sp = 2 + Math.random() * 5.5;
        sparksRef.current.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1, c: FIREWORK_COLORS[i % 6] });
      }
      if (frameRef.current == null) loop();
    },
    [loop],
  );

  const show = useCallback(() => {
    if (stageRef.current !== 'closed') return;
    lastFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    stageRef.current = 'gift';
    setGiftOpen(false);
    setStage('gift');
    prevOverflowRef.current = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    overlayFrameRef.current = window.requestAnimationFrame(() => setOverlayOn(true));
    later(() => unwrapRef.current?.focus({ preventScroll: true }), 80);
  }, [later]);

  const close = useCallback(() => {
    if (stageRef.current === 'closed') return;
    stageRef.current = 'closed';
    setStage('closed');
    setOverlayOn(false);
    document.documentElement.style.overflow = prevOverflowRef.current;
    const last = lastFocusRef.current;
    if (last?.isConnected) last.focus({ preventScroll: true });
  }, []);

  const reveal = useCallback(() => {
    if (stageRef.current !== 'gift') return;
    stageRef.current = 'card';
    setStage('card');
  }, []);

  const unwrap = useCallback(() => {
    if (stageRef.current !== 'gift' || giftOpen) return;
    setGiftOpen(true);
    const rect = giftRef.current?.getBoundingClientRect();
    if (rect) burst(rect.left + rect.width / 2, rect.top + rect.height * 0.35, 90);
    later(() => burst(window.innerWidth * 0.2, window.innerHeight * 0.3, 70), 200);
    later(() => burst(window.innerWidth * 0.8, window.innerHeight * 0.26, 70), 400);
    later(reveal, prefersReducedMotion() ? 0 : REVEAL_DELAY_MS);
  }, [burst, giftOpen, later, reveal]);

  useEffect(() => {
    if (
      !mounted ||
      !delayElapsed ||
      !ready ||
      batchLoading ||
      !offerReady ||
      hideTrialPromos ||
      !isSeasonalHeroLocalDateActive() ||
      hasOpenedRef.current
    ) {
      return;
    }
    hasOpenedRef.current = true;
    show();
  }, [mounted, delayElapsed, ready, batchLoading, offerReady, hideTrialPromos, show]);

  useEffect(() => {
    if (stage === 'card') cardRef.current?.focus({ preventScroll: true });
  }, [stage]);

  const canvasActive = stage !== 'closed';
  useEffect(() => {
    if (!canvasActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [canvasActive]);

  useEffect(() => {
    if (stage === 'closed') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = stageRef.current === 'card' ? cardRef.current : giftStageRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (stageRef.current === 'gift' && giftCloseRef.current) focusable.unshift(giftCloseRef.current);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [stage, close]);

  useEffect(
    () => () => {
      timersRef.current.forEach(window.clearTimeout);
      timersRef.current = [];
      if (overlayFrameRef.current != null) window.cancelAnimationFrame(overlayFrameRef.current);
      if (frameRef.current != null) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      sparksRef.current = [];
      if (stageRef.current !== 'closed') document.documentElement.style.overflow = prevOverflowRef.current;
    },
    [],
  );

  const onBackdropClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target === overlayRef.current && stageRef.current === 'card') close();
  };

  const onClaim = () => {
    const rect = claimRef.current?.getBoundingClientRect();
    if (rect) burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 40);
    close();
  };

  if (!mounted || !offer || !hasOpenedRef.current) return null;

  const seatsOpen = batch?.seats_remaining;
  const batchSize = batch?.max_seats;
  const showSeats =
    typeof seatsOpen === 'number' && Number.isFinite(seatsOpen) && typeof batchSize === 'number' && Number.isFinite(batchSize) && batchSize > 0;
  const safeBatchSize = showSeats ? Math.max(0, Math.trunc(batchSize as number)) : 0;
  const safeSeatsOpen = showSeats ? Math.max(0, Math.min(safeBatchSize, Math.trunc(seatsOpen as number))) : 0;
  const takenSeats = safeBatchSize - safeSeatsOpen;
  const batchItem =
    typeof batchSize === 'number' && Number.isFinite(batchSize) && batchSize > 0
      ? `Batch of up to ${Math.trunc(batchSize)} students`
      : 'Small batch of students';
  const seatsLabel = `${safeSeatsOpen} of ${safeBatchSize} seats open`;

  return createPortal(
    <>
      <div
        ref={overlayRef}
        className={`${styles['ny-ov']} ${overlayOn ? styles['ny-on'] : ''}`}
        onClick={onBackdropClick}
      >
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
          <symbol id="ny-ck" viewBox="0 0 20 20">
            <circle cx="10" cy="10" r="10" fill="currentColor" opacity=".16" />
            <path d="M6 10.4l2.7 2.7L14 7.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </symbol>
          <symbol id="ny-star" viewBox="0 0 16 16">
            <path d="M8 0l2 5.5L16 8l-6 2.5L8 16l-2-5.5L0 8l6-2.5z" fill="currentColor" />
          </symbol>
        </svg>

        {stage === 'gift' && (
          <button ref={giftCloseRef} className={styles['ny-x']} type="button" aria-label="Close" onClick={close}>
            <CloseIcon />
          </button>
        )}

        <section
          ref={giftStageRef}
          className={`${styles['ny-gstage']} ${giftOpen ? styles['ny-out'] : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ny-gift-title"
          hidden={stage !== 'gift'}
        >
          <div className={styles['ny-rays']} aria-hidden="true" />
          <button
            ref={giftRef}
            className={`${styles['ny-gift']} ${giftOpen ? styles['ny-open'] : ''}`}
            type="button"
            aria-label="Unwrap your New Year gift"
            onClick={unwrap}
          >
            <svg viewBox="0 0 200 210" aria-hidden="true">
              <defs>
                <linearGradient id="ny-gBody" x1="0" x2="1">
                  <stop offset="0" stopColor="#e2562c" />
                  <stop offset=".5" stopColor="#f58020" />
                  <stop offset="1" stopColor="#c2352d" />
                </linearGradient>
                <linearGradient id="ny-gLid" x1="0" x2="1">
                  <stop offset="0" stopColor="#ff9248" />
                  <stop offset=".5" stopColor="#ffb552" />
                  <stop offset="1" stopColor="#ea6c28" />
                </linearGradient>
                <linearGradient id="ny-gRib" x1="0" x2="1">
                  <stop offset="0" stopColor="#e9a200" />
                  <stop offset=".5" stopColor="#ffe27a" />
                  <stop offset="1" stopColor="#e9a200" />
                </linearGradient>
                <radialGradient id="ny-gGlow">
                  <stop offset="0" stopColor="#fffbe0" />
                  <stop offset=".4" stopColor="#fec40d" stopOpacity=".65" />
                  <stop offset="1" stopColor="#fec40d" stopOpacity="0" />
                </radialGradient>
              </defs>
              <ellipse className={styles['ny-shadow']} cx="100" cy="198" rx="66" ry="8" fill="#000" opacity=".38" />
              <ellipse className={styles['ny-glow']} cx="100" cy="96" rx="92" ry="72" fill="url(#ny-gGlow)" />
              <g className={styles['ny-gbody']}>
                <rect x="38" y="98" width="124" height="96" rx="9" fill="url(#ny-gBody)" />
                <rect x="92" y="98" width="16" height="96" fill="url(#ny-gRib)" />
                <rect x="38" y="98" width="124" height="14" fill="#000" opacity=".17" />
                <rect x="38" y="98" width="10" height="96" rx="5" fill="#fff" opacity=".12" />
              </g>
              <g className={styles['ny-glid']}>
                <rect x="26" y="70" width="148" height="36" rx="9" fill="url(#ny-gLid)" />
                <rect x="92" y="70" width="16" height="36" fill="url(#ny-gRib)" />
                <rect x="26" y="70" width="148" height="7" rx="3.5" fill="#fff" opacity=".22" />
                <path d="M100 70C80 32 42 42 53 65C60 78 88 76 100 70Z" fill="url(#ny-gRib)" />
                <path d="M100 70C120 32 158 42 147 65C140 78 112 76 100 70Z" fill="url(#ny-gRib)" />
                <path d="M100 70C84 48 62 52 66 64C70 72 88 74 100 70Z" fill="#a86a00" opacity=".22" />
                <path d="M100 70C116 48 138 52 134 64C130 72 112 74 100 70Z" fill="#a86a00" opacity=".22" />
                <rect x="91" y="60" width="18" height="16" rx="6" fill="#ffd34d" />
              </g>
              <path className={styles['ny-sp']} d="M26 34L29 40L35 43L29 46L26 52L23 46L17 43L23 40Z" fill="#ffe27a" />
              <path
                className={`${styles['ny-sp']} ${styles['ny-b']}`}
                d="M176 54L178.5 59L183.5 61.5L178.5 64L176 69L173.5 64L168.5 61.5L173.5 59Z"
                fill="#fff"
              />
              <path
                className={`${styles['ny-sp']} ${styles['ny-c']}`}
                d="M164 14L166 18L170 20L166 22L164 26L162 22L158 20L162 18Z"
                fill="#ffe27a"
              />
            </svg>
          </button>
          <h2 id="ny-gift-title">Your New Year gift is here</h2>
          <p>Unwrap it to see your offer.</p>
          <button ref={unwrapRef} className={styles['ny-unwrap']} type="button" onClick={unwrap}>
            Unwrap gift
          </button>
        </section>

        <section
          ref={cardRef}
          className={`${styles['ny-card']} ${stage === 'card' ? styles['ny-in'] : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ny-card-title"
          tabIndex={-1}
          hidden={stage !== 'card'}
        >
          <div className={styles['ny-head']}>
            <button className={styles['ny-x']} type="button" aria-label="Close offer" onClick={close}>
              <CloseIcon />
            </button>
            <div className={styles['ny-confetti']} aria-hidden="true">
              {HEADER_CONFETTI.map(([x, c, d]) => (
                <i key={`${x}-${d}`} style={{ '--x': x, '--c': c, '--d': d } as CSSProperties} />
              ))}
            </div>
            <div className={styles['ny-coins']} aria-hidden="true">
              <i>2</i>
              <i>0</i>
              <i>2</i>
              <i>7</i>
            </div>
            <div className={styles['ny-hny']}>
              <svg width="11" height="11" aria-hidden="true">
                <use href="#ny-star" />
              </svg>
              {batch?.offer_name || 'New Year Offer'}
              <svg width="11" height="11" aria-hidden="true">
                <use href="#ny-star" />
              </svg>
            </div>
            <h2 className={`${styles['ny-big']} ${styles['ny-bigtext']}`} id="ny-card-title">
              Start for {formatRupees(offer.amount)}
            </h2>
            <p>Pay the rest only after you&apos;re placed.</p>
            <p className={styles['ny-head-sub']}>Start 2027 with an offer letter.</p>
          </div>
          <div className={`${styles['ny-body']} ${styles['ny-stg']}`}>
            <div className={styles['ny-price']} style={{ '--i': 0 } as CSSProperties}>
              <div className={`${styles['ny-cell']} ${styles['ny-new']}`}>
                <span>Today</span>
                <b>{formatRupees(offer.amount)}</b>
                <small>{offer.evenSplit ? '50% · Seat confirmed' : 'Confirms your seat'}</small>
              </div>
              <svg
                className={styles['ny-arrow']}
                width="22"
                height="22"
                viewBox="0 0 18 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 3l6 6-6 6" />
              </svg>
              <div className={styles['ny-cell']}>
                <span>After placement</span>
                <b>{formatRupees(offer.remaining)}</b>
                <small>{offer.evenSplit ? '50% · Once placed' : "Once you're placed"}</small>
              </div>
            </div>
            <div className={styles['ny-save']} style={{ '--i': 1 } as CSSProperties}>
              <span>Total program fee</span>
              <b>{formatRupees(offer.regularAmount)}</b>
            </div>
            <ul className={styles['ny-list']} style={{ '--i': 2 } as CSSProperties}>
              <li>
                <svg className={styles['ny-ck']} aria-hidden="true">
                  <use href="#ny-ck" />
                </svg>
                AI-matched jobs
              </li>
              <li>
                <svg className={styles['ny-ck']} aria-hidden="true">
                  <use href="#ny-ck" />
                </svg>
                Dedicated placement coordinator
              </li>
              <li>
                <svg className={styles['ny-ck']} aria-hidden="true">
                  <use href="#ny-ck" />
                </svg>
                {batchItem}
              </li>
            </ul>
            {showSeats && (
              <div className={styles['ny-seats']} style={{ '--i': 3 } as CSSProperties}>
                <div>
                  <span>{seatsLabel}</span>
                  <em>{takenSeats} taken</em>
                </div>
                <div
                  className={styles['ny-seg']}
                  role="img"
                  aria-label={seatsLabel}
                  style={{ '--n': safeBatchSize } as CSSProperties}
                >
                  {Array.from({ length: safeBatchSize }, (_, k) => (
                    <i key={k} className={k < takenSeats ? styles['ny-t'] : undefined} style={{ '--k': k } as CSSProperties} />
                  ))}
                </div>
              </div>
            )}
            <div style={{ '--i': 4 } as CSSProperties}>
              <Link ref={claimRef} className={styles['ny-cta']} href={subscribeHref} onClick={onClaim}>
                Claim your seat
              </Link>
              <button className={styles['ny-later']} type="button" onClick={close}>
                Maybe later
              </button>
              <p className={styles['ny-fine']}>Remaining fee is payable upon confirmed placement.{' '}
                <Link href={TERMS_URL} className={styles['ny-fine-link']}>
                  Terms &amp; Conditions
                </Link>
              </p>
            </div>
          </div>
        </section>
      </div>
      <canvas ref={canvasRef} className={styles['ny-fx']} aria-hidden="true" />
    </>,
    document.body,
  );
}
