import { Suspense } from 'react';
import { StudentResumeRequiredView } from '@/components/dashboard/student/StudentResumeRequiredView';
import { LoadingState } from '@/components/ui/LoadingState';

export default function Page() {
  return (
    <Suspense fallback={<LoadingState />}>
      <StudentResumeRequiredView />
    </Suspense>
  );
}
