'use client';

import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  FileText,
  Loader2,
  LogOut,
  Sparkles,
  UploadCloud,
  Zap,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n/context';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { getLoginPathForRole } from '@/lib/auth/login-routes';
import { getInactiveStudentPath, getSafeRedirectPath, RESUME_UPLOAD_PATH } from '@/lib/auth/session';
import { BrandLogo } from '@/components/layout/Shell';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { cn } from '@/lib/utils';

const DEFAULT_DESTINATION = '/dashboard/student';
const MAX_SIZE_MB = 5;

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function StudentResumeRequiredView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const { logout } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const redirectParam = getSafeRedirectPath(searchParams.get('redirect'));
  const destination =
    redirectParam && !redirectParam.startsWith(RESUME_UPLOAD_PATH) ? redirectParam : DEFAULT_DESTINATION;

  useEffect(() => {
    if (!localStorage.getItem('access_token') || localStorage.getItem('user_type') !== 'student') {
      router.replace(getLoginPathForRole(localStorage.getItem('user_type') || 'student'));
      return;
    }

    let cancelled = false;
    api
      .getStudentResumeStatus()
      .then((status) => {
        if (cancelled) return;
        if (status.has_resume) {
          router.replace(destination);
          return;
        }
        setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        // 401 is handled by the API interceptor (refresh or force logout).
        if (axios.isAxiosError(err) && err.response?.status === 401) return;
        setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [router, destination]);

  const handleUpload = async (file: File) => {
    setError(null);
    if (file.type !== 'application/pdf') {
      setError(t('dashboard.student.resumeModal.invalidType'));
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(t('dashboard.student.resumeModal.tooLarge', { size: MAX_SIZE_MB }));
      return;
    }

    setSelectedFile(file);
    setUploading(true);
    try {
      await api.uploadStudentResume(file);
      localStorage.setItem('has_resume', 'true');
      setCompleted(true);
      toast.success(t('dashboard.student.resumeModal.success'));
      window.setTimeout(() => router.replace(destination), 1200);
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 403) {
        router.replace(getInactiveStudentPath());
        return;
      }
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        t('dashboard.student.resumeModal.uploadFailed');
      setError(String(msg));
      setSelectedFile(null);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const busy = uploading || completed;

  const onDrag = (e: DragEvent<HTMLDivElement>, active: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    if (!busy) setDragActive(active);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    onDrag(e, false);
    const file = e.dataTransfer.files?.[0];
    if (file && !busy) void handleUpload(file);
  };

  if (!ready) return <LoadingState />;

  const benefits = [
    { icon: Sparkles, label: t('dashboard.student.resumeModal.benefitMatch') },
    { icon: Zap, label: t('dashboard.student.resumeModal.benefitApply') },
    { icon: BadgeCheck, label: t('dashboard.student.resumeModal.benefitVisible') },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-muted px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-line-default md:grid-cols-[5fr_7fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-blue via-secondary-700 to-brand-sky p-8 text-white md:flex">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-white/5" />

          <div className="relative">
            <BrandLogo variant="onDark" />
          </div>

          <div className="relative space-y-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <Briefcase className="h-6 w-6" />
            </div>
            <h2 className="text-2xl font-semibold leading-snug">
              {t('dashboard.student.resumeModal.gateHeadline')}
            </h2>
            <ul className="space-y-3">
              {benefits.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-start gap-3 text-sm text-white/90">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-xs text-white/70">{t('dashboard.student.resumeModal.gateFooter')}</p>
        </aside>

        <section className="flex flex-col p-6 sm:p-10">
          <div className="mb-8 flex items-center justify-between gap-4">
            <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-blue">
              {t('dashboard.student.resumeModal.gateEyebrow')}
            </span>
            <button
              type="button"
              onClick={logout}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition hover:text-brand-red disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {t('common.nav.logout')}
            </button>
          </div>

          <h1 className="text-2xl font-semibold text-ink-primary sm:text-3xl">
            {t('dashboard.student.resumeModal.requiredTitle')}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{t('dashboard.student.resumeModal.requiredSubtitle')}</p>

          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            disabled={busy}
            onChange={(e) => e.target.files?.[0] && void handleUpload(e.target.files[0])}
          />

          <div className="mt-8">
            {completed ? (
              <div className="flex flex-col items-center rounded-2xl border border-brand-green/30 bg-green-50 px-6 py-10 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-sm">
                  <CheckCircle2 className="h-8 w-8 text-brand-green" />
                </div>
                <p className="text-lg font-semibold text-ink-primary">
                  {t('dashboard.student.resumeModal.completeTitle')}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('dashboard.student.resumeModal.redirecting')}
                </p>
              </div>
            ) : uploading && selectedFile ? (
              <div className="rounded-2xl border border-line-default bg-surface-muted/50 p-5">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-brand-red">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-primary">{selectedFile.name}</p>
                    <p className="text-xs text-ink-muted">{formatFileSize(selectedFile.size)}</p>
                  </div>
                  <Loader2 className="h-5 w-5 animate-spin text-brand-blue" />
                </div>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line-default">
                  <div className="h-full w-2/3 animate-pulse rounded-full bg-brand-blue" />
                </div>
                <p className="mt-2 text-xs text-ink-muted">{t('dashboard.student.resumeModal.uploading')}</p>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => inputRef.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
                onDragEnter={(e) => onDrag(e, true)}
                onDragOver={(e) => onDrag(e, true)}
                onDragLeave={(e) => onDrag(e, false)}
                onDrop={onDrop}
                className={cn(
                  'group flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center outline-none transition',
                  'focus-visible:ring-2 focus-visible:ring-secondary-100',
                  dragActive
                    ? 'scale-[1.01] border-brand-blue bg-primary-50'
                    : 'border-line-default bg-surface-muted/40 hover:border-brand-sky hover:bg-primary-50/50',
                )}
              >
                <div
                  className={cn(
                    'mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-line-default transition',
                    'group-hover:-translate-y-0.5',
                    dragActive && '-translate-y-1',
                  )}
                >
                  <UploadCloud className="h-8 w-8 text-brand-blue" />
                </div>
                <p className="text-base font-semibold text-ink-primary">
                  {dragActive
                    ? t('dashboard.student.resumeModal.dropActive')
                    : t('dashboard.student.resumeModal.dropTitle')}
                </p>
                <p className="mt-1 text-sm text-ink-muted">{t('dashboard.student.resumeModal.dropOr')}</p>
                <Button
                  type="button"
                  className="mt-4 px-5"
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                  }}
                >
                  {t('dashboard.student.resumeModal.browse')}
                </Button>
                <div className="mt-5 flex items-center gap-2 text-xs text-ink-muted">
                  <span className="rounded-md bg-white px-2 py-0.5 font-medium ring-1 ring-line-default">PDF</span>
                  <span className="rounded-md bg-white px-2 py-0.5 font-medium ring-1 ring-line-default">
                    {t('dashboard.student.resumeModal.maxSize', { size: MAX_SIZE_MB })}
                  </span>
                </div>
              </div>
            )}

            {error ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-brand-red/30 bg-red-50 px-3 py-2.5 text-sm text-brand-red">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}
          </div>

          <p className="mt-6 text-xs text-ink-muted">{t('dashboard.student.resumeModal.privacyHint')}</p>
        </section>
      </div>
    </div>
  );
}
