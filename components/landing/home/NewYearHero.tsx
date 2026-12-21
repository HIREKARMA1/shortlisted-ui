'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { UserRound } from 'lucide-react';
import { ctaLabel } from '@/lib/home/content';
import { useTranslation } from '@/lib/i18n/context';
import { useHome, type BatchInfo } from './HomeProvider';
import styles from './NewYearHero.module.css';

type SeatsAvailabilityState =
  | { status: 'loading'; text: 'Checking availability...' }
  | { status: 'available'; seats: number; text: string }
  | { status: 'fallback'; text: 'Limited seats' };

function getSeatsAvailability(batch: BatchInfo | null, loading: boolean): SeatsAvailabilityState {
  if (loading) {
    return { status: 'loading', text: 'Checking availability...' };
  }
  if (!batch || batch.seats_remaining == null || !Number.isFinite(batch.seats_remaining)) {
    return { status: 'fallback', text: 'Limited seats' };
  }
  const maxSeats =
    typeof batch.max_seats === 'number' && Number.isFinite(batch.max_seats)
      ? Math.max(0, Math.trunc(batch.max_seats))
      : null;
  const seats = Math.max(0, Math.trunc(batch.seats_remaining));
  const openSeats = maxSeats === null ? seats : Math.min(maxSeats, seats);
  return {
    status: 'available',
    seats: openSeats,
    text: String(openSeats),
  };
}

const ROCKET_BURSTS = [
  { x: 300, y: 170, size: 440, color: '#fec40d', delay: 0 },
  { x: 130, y: 120, size: 240, color: '#00a2e5', delay: 0.7 },
  { x: 650, y: 90, size: 270, color: '#f58020', delay: 1.1 },
  { x: 1030, y: 110, size: 300, color: '#ff6b8b', delay: 1.5 },
  { x: 1215, y: 250, size: 200, color: '#ffffff', delay: 1.9 },
] as const;

const DUST = [
  [1127, 391, 6, 1.3],
  [1192, 203, 4, 1.7],
  [1119, 241, 6, 1.7],
  [888, 286, 3, 3.5],
  [932, 280, 6, 0.8],
  [613, 267, 3, 2.5],
  [1204, 396, 3, 3.9],
  [798, 304, 3, 3.4],
  [589, 336, 6, 4.6],
  [787, 374, 6, 4.0],
  [1225, 202, 4, 4.4],
  [887, 451, 3, 0.7],
  [934, 257, 4, 4.8],
  [624, 496, 3, 1.0],
  [838, 204, 4, 4.5],
  [1052, 208, 4, 2.5],
  [1050, 301, 6, 2.1],
  [696, 247, 6, 3.5],
  [676, 511, 4, 3.6],
  [555, 338, 3, 2.8],
] as const;

const CONFETTI = [
  [427, '#fec40d', -4.7, 7.2],
  [489, '#fec40d', -0.5, 11],
  [301, '#098855', -9, 8.2],
  [692, '#d64246', -6.4, 8.4],
  [539, '#00a2e5', -2.1, 11.3],
  [727, '#00a2e5', -2, 11.6],
  [1047, '#d64246', -2.1, 9.3],
  [859, '#d64246', -0.7, 9.8],
  [737, '#d64246', -5.1, 11.7],
  [922, '#d64246', -7, 11],
  [134, '#d64246', -8.6, 11.2],
  [400, '#f58020', -4.8, 10.1],
  [35, '#00a2e5', -4.8, 7.8],
  [204, '#fec40d', -3.6, 7.4],
] as const;

const SPARKLES = [
  [889, 167, 0.8, 2.0],
  [948, 254, 1.0, 1.3],
  [734, 442, 1.0, 2.2],
  [187, 307, 0.9, 0.5],
  [1009, 339, 1.1, 0.6],
  [366, 290, 1.1, 0.3],
  [295, 90, 1.1, 0.9],
  [790, 336, 0.8, 2.2],
  [506, 223, 0.9, 0.1],
] as const;

export function NewYearHero() {
  const { t } = useTranslation();
  const { trialHref, dashboardHref, hideTrialPromos, ready, batch, batchLoading } = useHome();
  const primary = hideTrialPromos ? dashboardHref : trialHref;
  const tryLabel = hideTrialPromos ? 'Go to dashboard' : `${ctaLabel} →`;

  const seatsAvailability = getSeatsAvailability(batch, batchLoading);
  const availableSeatCount = seatsAvailability.status === 'available' ? seatsAvailability.seats : null;
  const batchCapacity =
    typeof batch?.max_seats === 'number' && Number.isFinite(batch.max_seats) && batch.max_seats > 0
      ? Math.trunc(batch.max_seats)
      : null;
  const gridCapacity = batchCapacity ?? 12;
  const openSeats =
    availableSeatCount !== null ? Math.max(0, Math.min(gridCapacity, Math.trunc(availableSeatCount))) : null;
  const filledSeats = openSeats !== null ? gridCapacity - openSeats : null;

  const virtualDeskValue = t('landing.stats.access.value');
  const coordinatorValue = '4';

  const seatsCaption = batchLoading
    ? 'CHECKING'
    : openSeats === null
      ? 'LIMITED'
      : openSeats === 0
        ? 'FULL'
        : 'SEATS OPEN';

  return (
    <section className={styles['ny-hero']} id="home">
      <div className={styles['ny-bg-left']} aria-hidden="true" />
      <div className={styles['ny-bg-beam']} aria-hidden="true" />
      <div className={styles['ny-bg-glow']} aria-hidden="true" />

      <div className={styles['ny-stage']} aria-hidden="true">
        {DUST.map(([left, top, size, delay], index) => (
          <span
            key={`dust-${index}`}
            className={styles['ny-dust']}
            style={{
              left: `${left}px`,
              top: `${top}px`,
              width: `${size}px`,
              height: `${size}px`,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
        {ROCKET_BURSTS.map((burst, index) => (
          <span key={`rocket-${index}`}>
            <span
              className={styles['ny-rk']}
              style={
                {
                  left: `${burst.x - 1}px`,
                  '--h': `calc(${burst.y}px - 100cqh)`,
                  animationDelay: `${burst.delay}s`,
                } as CSSProperties
              }
            />
            <span
              className={styles['ny-bu']}
              style={
                {
                  left: `${burst.x - burst.size / 2}px`,
                  top: `${burst.y - burst.size / 2}px`,
                  width: `${burst.size}px`,
                  height: `${burst.size}px`,
                  '--c': burst.color,
                  animationDelay: `${burst.delay}s`,
                } as CSSProperties
              }
            />
          </span>
        ))}
        {CONFETTI.map(([left, color, delay, duration], index) => (
          <span
            key={`conf-${index}`}
            className={styles['ny-conf']}
            style={{
              left: `${left}px`,
              background: color,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
            }}
          />
        ))}
        {SPARKLES.map(([left, top, scale, delay], index) => (
          <span
            key={`spark-${index}`}
            className={styles['ny-spark']}
            style={{
              left: `${left}px`,
              top: `${top}px`,
              scale: String(scale),
              animationDelay: `${delay}s`,
            }}
          />
        ))}
      </div>

      <div className={styles['ny-inner']}>
        <div className={styles['ny-grid']}>
          <div className={styles['ny-copy']}>
            <p className={styles['ny-script']}>Happy New Year</p>
            <h1 className={styles['ny-h1']}>
              Open your <span className={styles['ny-2027']}>2027</span>
              <br />
              <span className={styles['ny-gold']}>placement chapter.</span>
            </h1>
            <p className={styles['ny-lead']}>
              Subscribe once. Join a curated batch of {gridCapacity} – get AI-matched jobs from top companies, 24/7
              application tracking and a human coordinator focused on your placement every day.
            </p>
            <div className={styles['ny-actions']}>
              {ready && (
                <Link href={primary} className={styles['ny-btn-primary']}>
                  {tryLabel}
                </Link>
              )}
              <Link href="/auth/register" className={styles['ny-btn-ghost']}>
                Claim Your Seat
              </Link>
            </div>
          </div>

          <aside
            className={styles['ny-card']}
            aria-label="Active cohort"
          >
            <header className={styles['ny-card-header']}>
              <div>
                <p className={styles['ny-card-kicker']}>Active cohort</p>
                <h2 className={styles['ny-card-title']}>{batch?.batch_name || 'Current cohort'}</h2>
              </div>
              <div
                className={styles['ny-seats-block']}
                role="group"
                aria-label={
                  openSeats === null
                    ? 'Seat availability unavailable'
                    : `${openSeats} of ${gridCapacity} seats open`
                }
              >
                <div className={styles['ny-seats-line']}>
                  {batchLoading || seatsAvailability.status === 'loading' ? (
                    <span className={styles['ny-seats-skeleton']} aria-hidden="true" />
                  ) : seatsAvailability.status === 'fallback' ? (
                    <span className={styles['ny-seats-num']}>—</span>
                  ) : (
                    <span className={styles['ny-seats-num']}>{openSeats}</span>
                  )}
                  <span className={styles['ny-seats-total']}>/{gridCapacity}</span>
                </div>
                <p className={styles['ny-seats-label']}>
                  {batchLoading ? 'CHECKING' : seatsCaption}
                </p>
              </div>
            </header>

            <div className={styles['ny-coordinator']}>
              <span className={styles['ny-coordinator-icon']} aria-hidden="true">
                <UserRound size={20} strokeWidth={2} />
              </span>
              <div className={styles['ny-coordinator-meta']}>
                <p className={styles['ny-coordinator-kicker']}>Primary lead</p>
                <p className={styles['ny-coordinator-name']}>Placement coordinator</p>
              </div>
              <span className={styles['ny-support-pill']}>24/7 Support</span>
            </div>

            <div className={styles['ny-seat-grid']} role="group" aria-label={`${gridCapacity} cohort seats`}>
              {Array.from({ length: gridCapacity }, (_, index) => {
                const filled = filledSeats !== null && index < filledSeats;
                const open = filledSeats !== null && !filled;
                let className = styles['ny-seat-pending'];
                if (filled) className = styles['ny-seat-filled'];
                else if (open) className = styles['ny-seat-open'];
                return (
                  <div
                    key={index}
                    role="img"
                    className={`${styles['ny-seat-tile']} ${className}`}
                    aria-label={`Seat ${index + 1}, ${
                      filledSeats === null ? 'availability checking' : filled ? 'filled' : 'open'
                    }`}
                  />
                );
              })}
            </div>

            <div className={styles['ny-status-row']} aria-label="Batch status: Enrollment open">
              <span className={styles['ny-status-dot']} aria-hidden="true" />
              <span>BATCH STATUS&nbsp; Enrollment open</span>
            </div>
          </aside>
        </div>

        {/* Placement Pass — temporarily hidden
        <section className={styles['ny-pass']} aria-labelledby="ny-journey-title">
          <h2 className="sr-only" id="ny-journey-title">
            Your placement journey
          </h2>
          <div className={styles['ny-pass-stub']}>
            <span className={styles['ny-pass-days']}>60</span>
            <span className={styles['ny-pass-days-label']}>Days</span>
            <span className={styles['ny-pass-year']}>2027</span>
          </div>
          <span className={styles['ny-pass-perf']} aria-hidden="true" />
          <ol className={styles['ny-pass-milestones']}>
            {['Profile', 'Assessment', 'Jobs', 'Interview'].map((label, index) => (
              <li key={label} className={styles['ny-pass-step']} style={{ '--i': index } as CSSProperties}>
                <span className={styles['ny-pass-icon']} />
                <span className={styles['ny-pass-label']}>{label}</span>
              </li>
            ))}
          </ol>
          <span className={styles['ny-pass-perf']} aria-hidden="true" />
          <div className={styles['ny-pass-seal']} style={{ '--i': 4 } as CSSProperties}>
            <span className={styles['ny-pass-seal-icon']} />
            <span className={styles['ny-pass-seal-title']}>Offer</span>
            <span className={styles['ny-pass-seal-sub']}>letter</span>
          </div>
        </section>
        */}
      </div>

      <div className={styles['ny-stats-bar']}>
        <dl className={styles['ny-stats-content']}>
          <div className="min-w-0 text-center sm:text-left">
            <dt className="sr-only">Students per batch</dt>
            {batchLoading ? (
              <div
                className="mx-auto h-7 w-[3ch] animate-pulse rounded bg-white/20 sm:mx-0"
                aria-label="Loading batch capacity"
              />
            ) : (
              <dd className={`${styles['ny-stat-value']} inline-block min-w-[3ch] text-center text-[26px] font-extrabold leading-none tracking-tight text-white tabular-nums sm:text-left`}>
                {batchCapacity ?? '—'}
              </dd>
            )}
            <p className={`${styles['ny-stat-label']} mt-1 text-[13px] font-medium leading-snug text-white/95`}>Students per batch</p>
          </div>

          <div className="min-w-0 text-center sm:text-left even:border-l even:border-white/20 even:pl-3 lg:border-l lg:pl-6">
            <dt className="sr-only">Seats open</dt>
            {seatsAvailability.status === 'loading' ? (
              <div className="flex flex-col items-center sm:items-start">
                <div className="h-7 w-[3ch] animate-pulse rounded bg-white/20" />
                <p className={`${styles['ny-stat-label']} mt-1 text-[13px] font-medium leading-snug text-white/95`}>Checking availability...</p>
              </div>
            ) : seatsAvailability.status === 'available' ? (
              <>
                <dd className={`${styles['ny-stat-value']} inline-block min-w-[3ch] text-center text-[26px] font-extrabold leading-none tracking-tight text-white tabular-nums sm:text-left`}>
                  {availableSeatCount}
                </dd>
                <p className={`${styles['ny-stat-label']} mt-1 text-[13px] font-medium leading-snug text-white/95`}>Seats open</p>
              </>
            ) : (
              <>
                <dd className={`${styles['ny-stat-value']} text-[22px] font-extrabold leading-none tracking-tight text-[#ffd36b] sm:text-[26px]`}>
                  Limited seats
                </dd>
                <p className={`${styles['ny-stat-label']} mt-1 text-[13px] font-medium leading-snug text-white/95`}>Seats open</p>
              </>
            )}
          </div>

          <div className="min-w-0 border-t border-white/20 pt-3 text-center sm:text-left even:border-l even:pl-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <dt className="sr-only">Virtual placement desk</dt>
            <dd className={`${styles['ny-stat-value']} text-[26px] font-extrabold leading-none tracking-tight text-white tabular-nums`}>
              {virtualDeskValue}
            </dd>
            <p className={`${styles['ny-stat-label']} mt-1 text-[13px] font-medium leading-snug text-white/95`}>Virtual placement desk</p>
          </div>

          <div className="min-w-0 border-t border-white/20 pt-3 text-center sm:text-left even:border-l even:pl-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <dt className="sr-only">Coordinator</dt>
            <dd className={`${styles['ny-stat-value']} text-[26px] font-extrabold leading-none tracking-tight text-white tabular-nums`}>
              {coordinatorValue}
            </dd>
            <p className={`${styles['ny-stat-label']} mt-1 text-[13px] font-medium leading-snug text-white/95`}>Coordinator</p>
          </div>
        </dl>
      </div>
    </section>
  );
}

export default NewYearHero;