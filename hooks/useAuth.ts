'use client';

import { useRouter } from 'next/navigation';
import { parseHasResume, resolvePostAuthPath, Session } from '@/lib/auth/session';
import { logoutToLogin } from '@/lib/auth/logout';
import { api, TokenResponse, UserType } from '@/lib/api';

export function sessionFromToken(data: TokenResponse): Session {
  return {
    accessToken: data.access_token,
    userType: data.user_type,
    userName: data.name,
    accessStatus: data.access_status || '',
    signupChannel: data.signup_channel || 'web',
    hasResume: parseHasResume(data.has_resume),
  };
}

export function useAuth() {
  const router = useRouter();

  const saveSession = (data: TokenResponse) => {
    localStorage.setItem('access_token', data.access_token);
    localStorage.setItem('refresh_token', data.refresh_token);
    localStorage.setItem('user_type', data.user_type);
    localStorage.setItem('user_name', data.name);
    localStorage.setItem('access_status', data.access_status || '');
    localStorage.setItem('signup_channel', data.signup_channel || 'web');
    const hasResume = parseHasResume(data.has_resume);
    if (hasResume === null) localStorage.removeItem('has_resume');
    else localStorage.setItem('has_resume', String(hasResume));
  };

  const logout = () => {
    logoutToLogin({ flashSuccess: true });
  };

  const login = async (
    email: string,
    password: string,
    user_type: UserType,
    redirectTo?: string | null,
  ) => {
    const data = await api.login(email, password, user_type);
    saveSession(data);
    router.push(resolvePostAuthPath(sessionFromToken(data), redirectTo));
  };

  const getUserType = (): UserType | null => {
    if (typeof window === 'undefined') return null;
    return (localStorage.getItem('user_type') as UserType) || null;
  };

  return { login, logout, saveSession, getUserType };
}
