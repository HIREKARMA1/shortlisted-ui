'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { getLoginPathForRole } from '@/lib/auth/login-routes';
import { getInactiveStudentPath } from '@/lib/auth/session';
import { fetchStudentDashboard } from '@/lib/studentDashboard';

export function useStudentActiveGate() {
  const router = useRouter();

  useEffect(() => {
    const enforce = () => {
      if (!localStorage.getItem('access_token')) {
        router.replace(getLoginPathForRole('student'));
        return;
      }
      if (localStorage.getItem('user_type') !== 'student') {
        router.replace(getLoginPathForRole(localStorage.getItem('user_type')));
        return;
      }

      fetchStudentDashboard()
        .then((data) => {
          const student = (data.student || {}) as {
            access_status?: string;
            signup_channel?: string;
          };
          const status = String(student?.access_status || '');
          const channel = String(
            student?.signup_channel || localStorage.getItem('signup_channel') || 'web',
          );
          localStorage.setItem('access_status', status);
          localStorage.setItem('signup_channel', channel);
          if (status === 'inactive') {
            router.replace(getInactiveStudentPath());
            return;
          }
          if (status !== 'active' && channel === 'whatsapp') {
            router.replace('/subscribe/review');
          }
        })
        .catch((err) => {
          // 401 is handled by the API interceptor (refresh or force logout).
          if (axios.isAxiosError(err) && err.response?.status === 401) return;
          const channel = localStorage.getItem('signup_channel') || 'web';
          if (channel === 'whatsapp') router.replace('/subscribe/review');
        });
    };

    enforce();

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) enforce();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [router]);
}
