'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import { plans } from '@/lib/home/content';
import { TERMS_URL } from '@/lib/legal-links';
import { useHome } from './HomeProvider';
import { OutlineLink, PrimaryLink } from './primitives';
import styles from './PlansAndBatch.module.css';

const STAR_COLORS = ['#ffd45a', '#e8edf7', '#fec40d', '#c9d3ea'];
const CONFETTI_COLORS = ['#fec40d', '#ffe08a', '#e8edf7', '#f58020', '#00a2e5', '#ff6b8b'];

type HangingStar = { x: number; y: number; drop: number; r: number; color: string; delay: number; id: number };

function starPath(cx: number, cy: number, outer: number) {
  const inner = outer * 0.45;
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    d += `${i === 0 ? 'M' : 'L'}${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  }
  return `${d}Z`;
}

function buildGarland(width: number) {
  const segments = Math.max(4, Math.round(width / 300));
  const segmentWidth = width / segments;
  let path = 'M0 6';
  const stars: HangingStar[] = [];
  let index = 0;

  for (let segment = 0; segment < segments; segment += 1) {
    path += ` Q${segment * segmentWidth + segmentWidth / 2} 46 ${(segment + 1) * segmentWidth} 6`;
    for (let starIndex = 1; starIndex < 4; starIndex += 1) {
      const t = starIndex / 4;
      stars.push({
        x: segment * segmentWidth + t * segmentWidth,
        y: 2 * t * (1 - t) * 40 + 6,
        drop: index % 2 === 0 ? 22 : 34,
        r: index % 3 === 1 ? 7 : 9,
        color: STAR_COLORS[index % STAR_COLORS.length],
        delay: (index % 5) * 0.4,
        id: index,
      });
      index += 1;
    }
  }

  return { path, stars };
}

function PlansStarGarland() {
  const [width, setWidth] = useState(1200);
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth);
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const { path, stars } = buildGarland(width);
  return (
    <svg className={styles.stringLights} viewBox={`0 0 ${width} 90`} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d={path} fill="none" stroke="rgba(254,196,13,.45)" strokeWidth="1.5" />
      {stars.map((star) => (
        <g
          key={star.id}
          className={styles.hangingStar}
          style={{ animationDelay: `${star.delay}s`, transformOrigin: `${star.x}px ${star.y}px` }}
        >
          <line x1={star.x} y1={star.y} x2={star.x} y2={star.y + star.drop - star.r} stroke="rgba(232,237,247,.45)" strokeWidth="1" />
          <circle cx={star.x} cy={star.y + star.drop} r={star.r * 1.9} fill={star.color} opacity=".18" />
          <path d={starPath(star.x, star.y + star.drop, star.r)} fill={star.color} />
        </g>
      ))}
    </svg>
  );
}

function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    const pieces: { x: number; y: number; w: number; h: number; v: number; o: number; spin: number; angle: number; color: string }[] = [];
    const size = () => {
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
    };
    size();
    for (let i = 0; i < 55; i += 1) {
      pieces.push({
        x: Math.random() * width,
        y: Math.random() * height,
        w: Math.random() * 4 + 3,
        h: Math.random() * 6 + 5,
        v: Math.random() * 0.6 + 0.35,
        o: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.08,
        angle: Math.random() * Math.PI,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      });
    }

    const draw = () => {
      context.clearRect(0, 0, width, height);
      pieces.forEach((piece) => {
        piece.y += piece.v;
        piece.o += 0.02;
        piece.x += Math.sin(piece.o) * 0.4;
        piece.angle += piece.spin;
        if (piece.y > height + 10) {
          piece.y = -10;
          piece.x = Math.random() * width;
        }
        context.save();
        context.translate(piece.x, piece.y);
        context.rotate(piece.angle);
        context.globalAlpha = 0.55;
        context.fillStyle = piece.color;
        context.fillRect(-piece.w / 2, (-piece.h / 2) * Math.abs(Math.cos(piece.o * 2)), piece.w, piece.h * Math.abs(Math.cos(piece.o * 2)) + 0.5);
        context.restore();
      });
      frame = window.requestAnimationFrame(draw);
    };

    window.addEventListener('resize', size);
    frame = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', size);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.embers} aria-hidden="true" />;
}

function GiftBadge() {
  return (
    <svg className={styles.gift} viewBox="0 0 60 60" aria-hidden="true">
      <path d="M30 17c-4-9-15-11-15-4 0 5 9 5 15 4z" fill="#ffd45a" />
      <path d="M30 17c4-9 15-11 15-4 0 5-9 5-15 4z" fill="#fec40d" />
      <rect x="10" y="26" width="40" height="26" rx="4" fill="#e8590c" />
      <rect x="7" y="17" width="46" height="12" rx="3" fill="#f58020" />
      <rect x="26" y="17" width="8" height="35" fill="#ffd45a" />
      <circle cx="30" cy="17" r="4" fill="#fec40d" />
    </svg>
  );
}

function formatInr(value: number) {
  return `₹${value.toLocaleString('en-IN')}`;
}

export function PlansAndBatch() {
  const { batch, paymentConfig, hideTrialPromos, trialHref, dashboardHref, subscribeHref } = useHome();
  const amount = batch?.subscription_amount_inr ?? paymentConfig?.amount_inr;
  const regularAmount = batch?.regular_amount_inr ?? paymentConfig?.regular_amount_inr;
  const offerActive = batch?.offer_active ?? paymentConfig?.offer_active;
  const showOffer = Boolean(offerActive && amount != null && regularAmount != null && regularAmount > amount);
  // Split-fee enrollment: `amount` is paid now, the rest of the program fee after placement.
  const remaining = showOffer ? regularAmount! - amount! : 0;
  // Only label the split as 50% when it really is an even split.
  const evenSplit = showOffer && amount === remaining;

  return (
    <section
      id="plans"
      className={`${styles.plansSection} scroll-mt-[88px]`}
      aria-label="Plans and pricing"
    >
      <ConfettiCanvas />
      <PlansStarGarland />
      <div className={styles.inner}>
        <header className={styles.header}>
          <div className={styles.eyebrow}>Pricing · New Year Special</div>
          <h2 className={styles.title}>Start <span className={styles.titleAccent}>2027</span> with an offer letter</h2>
          <p className={styles.subtitle}>Try the free trial first, then enrol with a small payment now and pay the rest only after you&apos;re placed.</p>
        </header>

        <div className={styles.planGrid}>
          <article className={`${styles.card} ${styles.freeCard}`}>
            <div className={styles.tag}>{plans.trial.eyebrow}</div>
            <h3 className={styles.cardTitle}>{plans.trial.name}</h3>
            <div className={styles.price}>
              <span className={styles.priceBig}>Free</span>
              <small>{plans.trial.note}</small>
            </div>
            <ul className={styles.featureList}>
              {plans.trial.items.map((item) => (
                <li className={styles.featureItem} key={item}>
                  <i className={styles.checkIcon}><Check aria-hidden /></i>
                  {item}
                </li>
              ))}
            </ul>
            <p className={styles.note}>{plans.trial.description}</p>
            <OutlineLink href={hideTrialPromos ? dashboardHref : trialHref} className={styles.button}>
              {hideTrialPromos ? 'Go to dashboard' : plans.trial.cta}
            </OutlineLink>
          </article>

          <div className={styles.proShell}>
            <article className={`${styles.card} ${styles.proCard}`}>
              <GiftBadge />
              <div className={styles.ribbon}>
                {showOffer ? `🎉 ${(batch?.offer_name || 'NEW YEAR OFFER').toUpperCase()}` : plans.full.ribbon}
              </div>
              <div className={`${styles.tag} ${styles.proTag}`}>Full placement cell</div>
              <h3 className={styles.cardTitle}>{plans.full.name}</h3>
              {showOffer ? (
                <>
                  <div className={styles.price}>
                    <span className={`${styles.priceBig} ${styles.offerHeadline}`}>
                      Start for {formatInr(amount!)}
                    </span>
                  </div>
                  <p className={styles.offerSub}>
                    <span className={styles.wideOnly}>Pay the rest after placement</span>
                    <span className={styles.narrowOnly}>Rest after placement</span> · Total{' '}
                    <b>{formatInr(regularAmount!)}</b>
                  </p>
                  <div className={styles.split}>
                    <div className={`${styles.splitCell} ${styles.splitNow}`}>
                      <span>
                        Today {evenSplit && <em className={styles.splitPct}>50%</em>}
                      </span>
                      <b>{formatInr(amount!)}</b>
                    </div>
                    <ChevronRight className={styles.splitArrow} aria-hidden />
                    <div className={styles.splitCell}>
                      <span>
                        After placement {evenSplit && <em className={styles.splitPct}>50%</em>}
                      </span>
                      <b>{formatInr(remaining)}</b>
                    </div>
                  </div>
                </>
              ) : (
                <div className={styles.price}>
                  <span className={styles.priceBig}>{amount != null ? formatInr(amount) : 'At checkout'}</span>
                </div>
              )}
              <ul className={styles.featureList}>
                {plans.full.items.map((item) => (
                  <li className={styles.featureItem} key={item}>
                    <i className={styles.checkIcon}><Check aria-hidden /></i>
                    {item}
                  </li>
                ))}
              </ul>
              <p className={styles.note}>
                Split-fee enrollment applies. Remaining program fee is payable upon confirmed placement.{' '}
                <Link href={TERMS_URL} className={styles.noteLink}>
                  Read our Terms &amp; Conditions
                </Link>{' '}
                before you subscribe.
              </p>
              <PrimaryLink href={hideTrialPromos ? dashboardHref : subscribeHref} className={`${styles.button} ${styles.primaryButton}`}>
                {hideTrialPromos ? 'Go to dashboard' : 'Claim Your Seat'}
              </PrimaryLink>
            </article>
          </div>
        </div>

        <div className={styles.trust}>✨ Limited New Year seats · Here's to your placement in 2027 ✨</div>
      </div>
    </section>
  );
}
