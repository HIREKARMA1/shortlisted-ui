import { UserType } from '@/lib/api';

export type Session = {
  accessToken: string;
  userType: UserType;
  userName: string;
  accessStatus: string;
  signupChannel: string;
  /** `null` when unknown; the dashboard gate re-checks with the backend. */
  hasResume?: boolean | null;
};

export const RESUME_UPLOAD_PATH = '/onboarding/resume';

export function parseHasResume(value: string | boolean | null | undefined): boolean | null {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return null;
}

export function readSession(): Session | null {
  if (typeof window === 'undefined') return null;

  const accessToken = localStorage.getItem('access_token');
  if (!accessToken) return null;

  return {
    accessToken,
    userType: (localStorage.getItem('user_type') as UserType) || 'student',
    userName: localStorage.getItem('user_name') || '',
    accessStatus: localStorage.getItem('access_status') || '',
    signupChannel: localStorage.getItem('signup_channel') || 'web',
    hasResume: parseHasResume(localStorage.getItem('has_resume')),
  };
}

export function getLockedStudentPath(session: Pick<Session, 'signupChannel'>): string {
  return session.signupChannel === 'whatsapp' ? '/subscribe/review' : '/subscribe';
}

export function getInactiveStudentPath(): string {
  return '/dashboard/student/inactive';
}

export function getResumeUploadPath(redirectTo?: string | null): string {
  const safe = getSafeRedirectPath(redirectTo);
  if (!safe || safe.startsWith(RESUME_UPLOAD_PATH)) return RESUME_UPLOAD_PATH;
  return `${RESUME_UPLOAD_PATH}?redirect=${encodeURIComponent(safe)}`;
}

export function getStudentHomePath(
  session: Pick<Session, 'accessStatus' | 'signupChannel' | 'hasResume'>,
): string {
  if (session.accessStatus === 'inactive') return getInactiveStudentPath();
  if (session.accessStatus !== 'active' && session.signupChannel === 'whatsapp') {
    return '/subscribe/review';
  }
  if (session.hasResume === false) return RESUME_UPLOAD_PATH;
  return '/dashboard/student';
}

export function getPostLoginPath(session: Session): string {
  if (session.userType === 'super_admin') return '/dashboard/super-admin';
  if (session.userType === 'admin') return '/dashboard/admin';
  if (session.userType === 'student') return getStudentHomePath(session);
  if (session.accessStatus === 'inactive') return getInactiveStudentPath();
  if (session.accessStatus === 'active') return '/dashboard/student';
  return getLockedStudentPath(session);
}

/**
 * Where to send a user right after login/registration. Students without a resume
 * must upload one first; the requested page is preserved as `redirect`.
 */
export function resolvePostAuthPath(session: Session, redirectTo?: string | null): string {
  const safeRedirect = getSafeRedirectPath(redirectTo);
  const home = getPostLoginPath(session);
  if (session.userType === 'student' && home === RESUME_UPLOAD_PATH) {
    return getResumeUploadPath(safeRedirect);
  }
  return safeRedirect ?? home;
}

export function getSafeRedirectPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;

  try {
    const url = new URL(value, 'http://localhost');
    return url.origin === 'http://localhost' ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}
