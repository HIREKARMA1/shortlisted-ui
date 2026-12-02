'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { Briefcase, ClipboardList, Shield, Users } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/context';
import { useAuth } from '@/hooks/useAuth';
import { useStudentActiveGate } from '@/hooks/useStudentActiveGate';
import { getInactiveStudentPath } from '@/lib/auth/session';
import { fetchStudentDashboard } from '@/lib/studentDashboard';
import { applicationBadgeTone } from '@/lib/status';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';

export function StudentDashboardView() {
  const router = useRouter();
  const { t } = useTranslation();
  const { logout } = useAuth();
  useStudentActiveGate();
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!localStorage.getItem('access_token')) return;
    let cancelled = false;
    fetchStudentDashboard()
      .then((dashboard) => {
        if (cancelled) return;
        const studentRecord = dashboard.student as {
          access_status?: string;
          signup_channel?: string;
        };
        const status = String(studentRecord?.access_status || '');
        const channel = String(studentRecord?.signup_channel || localStorage.getItem('signup_channel') || 'web');
        localStorage.setItem('access_status', status);
        localStorage.setItem('signup_channel', channel);
        if (status === 'inactive') {
          router.replace(getInactiveStudentPath());
          return;
        }
        if (status !== 'active' && channel === 'whatsapp') {
          router.replace('/subscribe/review');
          return;
        }
        setData(dashboard);
      })
      .catch((err) => {
        if (cancelled) return;
        // 401 is handled by the API interceptor (refresh or force logout).
        if (axios.isAxiosError(err) && err.response?.status === 401) return;
        const channel = localStorage.getItem('signup_channel') || 'web';
        if (channel === 'whatsapp') router.replace('/subscribe/review');
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const student = (data?.student || {}) as Record<string, unknown>;
  const batch = (data?.batch || null) as Record<string, unknown> | null;
  const plan = String(student.plan || '');
  const offlinePayment = (student.offline_payment || {}) as {
    status?: string | null;
    rejection_reason?: string | null;
    message?: string | null;
  };
  const offlineStatus = String(offlinePayment.status || '');
  const accessLabel =
    offlineStatus === 'pending'
      ? t('dashboard.trial.paymentPending')
      : offlineStatus === 'rejected'
        ? t('dashboard.trial.paymentRejected')
        : plan === 'trial'
          ? t('dashboard.trial.planTrial')
          : plan === 'expired'
            ? t('dashboard.trial.planExpired')
            : plan === 'premium'
              ? t('dashboard.trial.planPremium')
              : String(student.access_status || '');
  const seatConfirmed = batch?.seat_confirmed !== false;
  const jobs = (data?.recent_jobs as Record<string, unknown>[]) || [];
  const apps = (data?.active_applications as Record<string, unknown>[]) || [];
  const canActivate = plan !== 'premium' && offlineStatus !== 'pending';

  return (
    <DashboardLayout
      role="student"
      title={t('dashboard.student.title')}
      subtitle={
        data
          ? t('dashboard.student.welcome', { name: String(student.name || '') })
          : t('dashboard.student.title')
      }
      onLogout={logout}
    >
      {!data ? <LoadingState /> : null}
      {data ? (
      <>
      {(offlineStatus === 'pending' || offlineStatus === 'rejected') && (
        <div
          className={`mb-6 rounded-xl border p-4 ${
            offlineStatus === 'pending'
              ? 'border-brand-orange/30 bg-brand-orange/5'
              : 'border-brand-red/30 bg-brand-red/5'
          }`}
        >
          <p className="font-semibold text-ink-primary">
            {offlineStatus === 'pending'
              ? t('dashboard.trial.paymentPending')
              : t('dashboard.trial.paymentRejected')}
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            {offlineStatus === 'pending'
              ? offlinePayment.message || t('dashboard.trial.paymentPendingBody')
              : t('dashboard.trial.paymentRejectedBody')}
          </p>
          {offlineStatus === 'rejected' && offlinePayment.rejection_reason && (
            <p className="mt-1 text-xs text-ink-muted">
              {t('dashboard.trial.paymentRejectedReason', {
                reason: offlinePayment.rejection_reason,
              })}
            </p>
          )}
          {offlineStatus === 'rejected' && (
            <div className="mt-3">
              <Link href="/subscribe">
                <Button variant="accent">{t('dashboard.trial.activatePlacement')}</Button>
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="mb-8 grid gap-4 md:grid-cols-3">
        <StatCard
          label={t('dashboard.student.stats.access')}
          value={<span className="capitalize">{accessLabel}</span>}
          accent="green"
          icon={Shield}
        />
        <StatCard
          label={t('dashboard.student.stats.batch')}
          value={batch ? String(batch.name) : t('dashboard.student.stats.batchAdminPending')}
          hint={
            batch && !seatConfirmed
              ? t('dashboard.trial.seatHint')
              : batch
                ? batch.admin_name
                  ? `${t('dashboard.student.stats.batchAdmin')}: ${String(batch.admin_name)}`
                  : t('dashboard.student.stats.batchAdminPending')
                : undefined
          }
          accent="sky"
          icon={Users}
        />
        <StatCard
          label={t('dashboard.student.stats.applications')}
          value={String(data.applications_count ?? 0)}
          accent="orange"
          icon={ClipboardList}
        />
      </div>

      <div className="card-surface mb-8 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="font-medium text-ink-primary">{t('dashboard.student.quickActions.title')}</p>
          <p className="text-sm text-ink-muted">{t('dashboard.student.quickActions.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canActivate && (
            <Link href="/subscribe">
              <Button variant="accent">{t('dashboard.trial.activatePlacement')}</Button>
            </Link>
          )}
          <Link href="/dashboard/student/jobs">
            <Button variant="secondary">
              <Briefcase className="mr-2 h-4 w-4" />
              {t('dashboard.student.quickActions.browseJobs')}
            </Button>
          </Link>
          <Link href="/dashboard/student/applications">
            <Button variant="ghost">{t('dashboard.student.quickActions.viewApplications')}</Button>
          </Link>
        </div>
      </div>

      <section className="mb-8">
        <SectionHeader
          title={t('dashboard.student.sections.jobs')}
          action={
            jobs.length > 0 ? (
              <Link href="/dashboard/student/jobs" className="link-brand">
                {t('common.actions.viewAll')} →
              </Link>
            ) : undefined
          }
        />
        {jobs.length === 0 ? (
          <EmptyState message={t('dashboard.student.empty.jobs')} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((job) => (
              <div key={String(job.id)} className="card-surface p-5 transition-shadow hover:shadow-elevated">
                <h3 className="font-semibold text-brand-blue">{String(job.title)}</h3>
                <p className="mt-1 text-sm text-ink-muted">
                  {String(job.company_name || job.location || '')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeader
          title={t('dashboard.student.sections.applications')}
          action={
            apps.length > 0 ? (
              <Link href="/dashboard/student/applications" className="link-brand">
                {t('common.actions.viewAll')} →
              </Link>
            ) : undefined
          }
        />
        {apps.length === 0 ? (
          <EmptyState message={t('dashboard.student.empty.applications')} />
        ) : (
          <div className="space-y-2">
            {apps.map((app) => (
              <div
                key={String(app.id)}
                className="flex items-center justify-between rounded-xl border border-line-default bg-white px-4 py-3"
              >
                <span className="font-medium">{String(app.job_title)}</span>
                <Badge tone={applicationBadgeTone(String(app.status))}>{String(app.status)}</Badge>
              </div>
            ))}
          </div>
        )}
      </section>
      </>
      ) : null}
    </DashboardLayout>
  );
}
