import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { config } from './config';
import { forceLogoutToLogin } from '@/lib/auth/logout';

export type UserType = 'student' | 'admin' | 'super_admin';

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  user_type: UserType;
  access_status?: string;
  signup_channel?: string;
  has_resume?: boolean | null;
  user_id: string;
  name: string;
  email: string;
}

export interface StudentResumeStatus {
  has_resume: boolean;
  resume_url?: string | null;
}

type RetriableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let isRefreshing = false;
let refreshWaiters: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function flushRefreshWaiters(error: unknown, token: string | null) {
  refreshWaiters.forEach((waiter) => {
    if (error || !token) waiter.reject(error);
    else waiter.resolve(token);
  });
  refreshWaiters = [];
}

function persistTokenResponse(data: TokenResponse) {
  localStorage.setItem('access_token', data.access_token);
  localStorage.setItem('refresh_token', data.refresh_token);
  localStorage.setItem('user_type', data.user_type);
  localStorage.setItem('user_name', data.name);
  localStorage.setItem('access_status', data.access_status || '');
  localStorage.setItem('signup_channel', data.signup_channel || 'web');
}

function isAuthEndpoint(url?: string) {
  if (!url) return false;
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/google') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/register') ||
    url.includes('/auth/forgot-password')
  );
}

class ApiClient {
  client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.api.fullUrl,
      headers: { 'Content-Type': 'application/json' },
    });

    this.client.interceptors.request.use((cfg) => {
      if (typeof FormData !== 'undefined' && cfg.data instanceof FormData) {
        // The instance default is application/json, which makes Axios stringify FormData
        // and drop the multipart fields the API expects.
        cfg.headers.set('Content-Type', 'multipart/form-data');
      }
      if (typeof window !== 'undefined') {
        const token = localStorage.getItem('access_token');
        if (token) cfg.headers.Authorization = `Bearer ${token}`;
      }
      return cfg;
    });

    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const original = error.config as RetriableRequestConfig | undefined;
        if (!original || error.response?.status !== 401 || isAuthEndpoint(original.url)) {
          return Promise.reject(error);
        }

        if (typeof window === 'undefined') {
          return Promise.reject(error);
        }

        if (original._retry) {
          forceLogoutToLogin();
          return Promise.reject(error);
        }

        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
          forceLogoutToLogin();
          return Promise.reject(error);
        }

        if (isRefreshing) {
          return new Promise<string>((resolve, reject) => {
            refreshWaiters.push({ resolve, reject });
          }).then((token) => {
            original.headers.Authorization = `Bearer ${token}`;
            return this.client(original);
          });
        }

        original._retry = true;
        isRefreshing = true;

        try {
          const { data } = await axios.post<TokenResponse>(
            `${config.api.fullUrl}/auth/refresh`,
            { refresh_token: refreshToken },
            { headers: { 'Content-Type': 'application/json' } },
          );
          persistTokenResponse(data);
          flushRefreshWaiters(null, data.access_token);
          original.headers.Authorization = `Bearer ${data.access_token}`;
          return this.client(original);
        } catch (refreshError) {
          flushRefreshWaiters(refreshError, null);
          forceLogoutToLogin();
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      },
    );
  }

  async refresh(refresh_token: string) {
    const res = await this.client.post<TokenResponse>('/auth/refresh', { refresh_token });
    return res.data;
  }

  async register(data: Record<string, unknown>) {
    const res = await this.client.post('/auth/register', data);
    return res.data;
  }

  async sendRegistrationOtp(email: string) {
    const res = await this.client.post('/auth/register/send-otp', { email });
    return res.data as {
      message: string;
      expires_in_minutes: number;
      expires_in_seconds?: number;
      rate_limit?: import('@/lib/otp-clock').OtpRateStatus;
    };
  }

  async verifyRegistrationOtp(email: string, otp: string) {
    const res = await this.client.post('/auth/register/verify-otp', { email, otp });
    return res.data as { verified: boolean; message: string };
  }

  async sendForgotPasswordOtp(email: string, user_type: UserType) {
    const res = await this.client.post('/auth/forgot-password/send-otp', { email, user_type });
    return res.data as {
      message: string;
      expires_in_minutes: number;
      expires_in_seconds?: number;
      rate_limit?: import('@/lib/otp-clock').OtpRateStatus;
    };
  }

  async verifyForgotPasswordOtp(email: string, otp: string, user_type: UserType) {
    const res = await this.client.post('/auth/forgot-password/verify-otp', { email, otp, user_type });
    return res.data as { verified: boolean; message: string };
  }

  async resetPassword(data: {
    email: string;
    otp: string;
    password: string;
    user_type: UserType;
  }) {
    const res = await this.client.post('/auth/forgot-password/reset', data);
    return res.data as { message: string };
  }

  async login(email: string, password: string, user_type: UserType) {
    const res = await this.client.post<TokenResponse>('/auth/login', { email, password, user_type });
    return res.data;
  }

  async loginWithGoogle(accessToken: string) {
    const res = await this.client.post<TokenResponse>('/auth/google', { access_token: accessToken });
    return res.data;
  }

  async getActiveBatch() {
    const res = await this.client.get('/public/batches/active');
    return res.data;
  }

  async getSiteInfo() {
    const res = await this.client.get('/public/site-info');
    return res.data as {
      office_address?: string;
      contact_email?: string;
      contact_phone?: string;
    };
  }

  async getTestimonials() {
    const res = await this.client.get('/public/testimonials');
    return res.data;
  }

  async getSuccessStories() {
    const res = await this.client.get('/public/success-stories');
    return res.data;
  }

  async getCommunity() {
    const res = await this.client.get('/public/community');
    return res.data;
  }

  async submitContact(data: { name: string; email: string; phone: string; message: string }) {
    const res = await this.client.post('/public/contact', data);
    return res.data;
  }

  async getPaymentConfig() {
    const res = await this.client.get('/payments/config');
    return res.data as {
      provider: string;
      amount_paise: number;
      amount_inr: number;
      regular_amount_paise?: number;
      regular_amount_inr?: number;
      offer_active?: boolean;
      offer_name?: string | null;
      offer_end_date?: string | null;
      savings_inr?: number;
      sales_contact_email?: string;
      sales_contact_phone?: string;
    };
  }

  async createPaymentOrder() {
    const res = await this.client.post('/payments/create-order');
    return res.data;
  }

  async submitOfflinePaymentRequest(data?: { utr?: string; note?: string }) {
    const res = await this.client.post('/payments/offline-request', data || {});
    return res.data as {
      status?: string | null;
      payment_id?: string | null;
      amount_paise?: number | null;
      amount_inr?: number | null;
      submitted_at?: string | null;
      rejection_reason?: string | null;
      message?: string | null;
    };
  }

  async getOfflinePaymentRequest() {
    const res = await this.client.get('/payments/offline-request/me');
    return res.data as {
      status?: string | null;
      payment_id?: string | null;
      amount_paise?: number | null;
      amount_inr?: number | null;
      submitted_at?: string | null;
      rejection_reason?: string | null;
      message?: string | null;
    };
  }

  async rejectOfflinePayment(data: { student_id: string; reason?: string }) {
    const res = await this.client.post('/payments/offline-reject', data);
    return res.data;
  }

  async verifyPayment(data: {
    order_id: string;
    payment_id: string;
    signature: string;
    status?: string;
  }) {
    const res = await this.client.post('/payments/verify', data);
    return res.data;
  }

  async getDashboardUncached() {
    const res = await this.client.get('/students/me/dashboard');
    return res.data;
  }

  async getDashboard(options?: { force?: boolean }) {
    const { fetchStudentDashboard } = await import('@/lib/studentDashboard');
    return fetchStudentDashboard(options);
  }

  async getJobs() {
    const res = await this.client.get('/students/me/jobs');
    return res.data;
  }

  async applyJob(jobId: string) {
    const res = await this.client.post(`/students/me/jobs/${jobId}/apply`);
    const { invalidateStudentDashboard } = await import('@/lib/studentDashboard');
    invalidateStudentDashboard();
    return res.data;
  }

  async getApplications() {
    const res = await this.client.get('/students/me/applications');
    return res.data;
  }

  async getStudentProfile() {
    const res = await this.client.get('/students/me/profile');
    return res.data;
  }

  async updateStudentProfile(data: Record<string, unknown>) {
    const res = await this.client.put('/students/me/profile', data);
    const { invalidateStudentDashboard } = await import('@/lib/studentDashboard');
    invalidateStudentDashboard();
    return res.data;
  }

  async getStudentProfileCompletion() {
    const res = await this.client.get('/students/me/profile-completion');
    return res.data;
  }

  async uploadStudentResume(file: File) {
    const form = new FormData();
    form.append('resume', file);
    const res = await this.client.post('/students/me/upload-resume', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    await this.onStudentResumeChanged();
    return res.data;
  }

  async getStudentResumeStatus(): Promise<StudentResumeStatus> {
    const res = await this.client.get('/students/me/resume-status');
    const data = res.data as StudentResumeStatus;
    localStorage.setItem('has_resume', data.has_resume ? 'true' : 'false');
    return data;
  }

  async getStudentResumes() {
    const res = await this.client.get('/students/me/resumes');
    return res.data;
  }

  async setCurrentStudentResume(resumeId: string) {
    const res = await this.client.put(`/students/me/resumes/${resumeId}/set-current`);
    await this.onStudentResumeChanged();
    return res.data;
  }

  async deleteStudentResume(resumeId: string) {
    await this.client.delete(`/students/me/resumes/${resumeId}`);
    await this.onStudentResumeChanged();
  }

  private async onStudentResumeChanged() {
    const { invalidateStudentDashboard } = await import('@/lib/studentDashboard');
    invalidateStudentDashboard();
    localStorage.removeItem('has_resume');
  }

  async uploadStudentProfilePicture(file: File) {
    const form = new FormData();
    form.append('profile_picture', file);
    const res = await this.client.post('/students/me/upload-profile-picture', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async uploadStudentCertificate(file: File, type: string) {
    const form = new FormData();
    form.append('certificate', file);
    form.append('type', type);
    const res = await this.client.post('/students/me/upload-certificate', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async listMyBatches(options?: { includeFreeTrial?: boolean }) {
    const res = await this.client.get('/admin/my-batches', {
      params: options?.includeFreeTrial ? { include_free_trial: true } : undefined,
    });
    return res.data;
  }

  async getBatchDetail(batchId: string) {
    const res = await this.client.get(`/admin/batches/${batchId}`);
    return res.data;
  }

  async getAdminJobs(batchId?: string) {
    const res = await this.client.get('/admin/jobs', {
      params: batchId ? { batch_id: batchId } : undefined,
    });
    return res.data;
  }

  async getJobApplicants(jobId: string, batchId: string) {
    const res = await this.client.get(`/admin/jobs/${jobId}/applicants`, {
      params: { batch_id: batchId },
    });
    return res.data;
  }

  async getCoordinatorStudents(options?: {
    batchId?: string;
    skip?: number;
    limit?: number;
    search?: string;
    accessStatus?: 'all' | 'active' | 'inactive';
    includeJobStats?: boolean;
  }) {
    const params: Record<string, string | number | boolean> = {
      skip: options?.skip ?? 0,
      limit: options?.limit ?? 20,
      include_job_stats: Boolean(options?.includeJobStats),
    };
    if (options?.batchId) params.batch_id = options.batchId;
    if (options?.search?.trim()) params.search = options.search.trim();
    if (options?.accessStatus && options.accessStatus !== 'all') {
      params.access_status = options.accessStatus;
    }
    const res = await this.client.get('/admin/my-students', { params });
    return res.data as {
      total: number;
      page: number;
      page_size: number;
      students: Record<string, unknown>[];
    };
  }

  async listAdmins() {
    const res = await this.client.get('/admin/admins');
    return res.data;
  }

  async createAdmin(data: Record<string, unknown>) {
    const res = await this.client.post('/admin/admins', data);
    return res.data;
  }

  async listAllBatches(options?: { includeFreeTrial?: boolean }) {
    const res = await this.client.get('/admin/batches', {
      params: options?.includeFreeTrial ? { include_free_trial: true } : undefined,
    });
    return res.data;
  }

  async createBatch(data: { name?: string; max_seats?: number; admin_id?: string }) {
    const res = await this.client.post('/admin/batches', data);
    return res.data;
  }

  async deleteBatch(batchId: string) {
    const res = await this.client.delete(`/admin/batches/${batchId}`);
    return res.data;
  }

  async reassignStudentBatch(studentId: string, batchId: string) {
    const res = await this.client.patch(`/admin/students/${studentId}/batch`, {
      batch_id: batchId,
    });
    return res.data;
  }

  async listStudents() {
    const res = await this.client.get('/admin/students');
    return res.data;
  }

  async lookupStudent(params: { email?: string; phone?: string }) {
    const res = await this.client.get('/admin/students/lookup', {
      params: {
        email: params.email || undefined,
        phone: params.phone || undefined,
      },
    });
    return res.data as {
      id: string;
      name: string;
      email: string;
      phone?: string | null;
      access_status: string;
      signup_channel?: string;
    };
  }

  async manualGrant(studentId: string) {
    const res = await this.client.post('/payments/manual-grant', { student_id: studentId });
    return res.data;
  }

  async recordOfflinePayment(data: FormData) {
    const res = await this.client.post('/payments/offline-record', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async updateOfflinePayment(paymentId: string, data: FormData) {
    const res = await this.client.put(`/payments/offline-record/${paymentId}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async listLeads(params?: {
    date_from?: string;
    date_to?: string;
    search?: string;
    page?: number;
    page_size?: number;
  }) {
    const res = await this.client.get('/admin/leads', { params });
    return res.data as {
      total: number;
      page: number;
      page_size: number;
      leads: Record<string, unknown>[];
    };
  }

  async assignBatchAdmin(batchId: string, adminId: string) {
    const res = await this.client.post(`/admin/batches/${batchId}/assign-admin`, { admin_id: adminId });
    return res.data;
  }

  async updateBatch(batchId: string, data: Record<string, unknown>) {
    const res = await this.client.patch(`/admin/batches/${batchId}`, data);
    return res.data;
  }

  async listCoordinators() {
    const res = await this.client.get('/admin/coordinators');
    return res.data;
  }

  async listTestimonials() {
    const res = await this.client.get('/admin/testimonials');
    return res.data;
  }

  async createTestimonial(data: FormData) {
    const res = await this.client.post('/admin/testimonials', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async updateTestimonialStatus(testimonialId: string, isActive: boolean) {
    const data = new FormData();
    data.append('is_active', String(isActive));
    const res = await this.client.patch(`/admin/testimonials/${testimonialId}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async deleteTestimonial(testimonialId: string) {
    const res = await this.client.delete(`/admin/testimonials/${testimonialId}`);
    return res.data;
  }

  async listSuccessStories() {
    const res = await this.client.get('/admin/success-stories');
    return res.data;
  }

  async createSuccessStory(data: FormData) {
    const res = await this.client.post('/admin/success-stories', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async updateSuccessStoryStatus(storyId: string, isActive: boolean) {
    const data = new FormData();
    data.append('is_active', String(isActive));
    const res = await this.client.patch(`/admin/success-stories/${storyId}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async deleteSuccessStory(storyId: string) {
    const res = await this.client.delete(`/admin/success-stories/${storyId}`);
    return res.data;
  }

  async listCommunityPhotos() {
    const res = await this.client.get('/admin/community-photos');
    return res.data;
  }

  async createCommunityPhoto(data: FormData) {
    const res = await this.client.post('/admin/community-photos', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async updateCommunityPhotoStatus(photoId: string, isActive: boolean, displayOrder?: number) {
    const data = new FormData();
    data.append('is_active', String(isActive));
    if (displayOrder !== undefined) data.append('display_order', String(displayOrder));
    const res = await this.client.patch(`/admin/community-photos/${photoId}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }

  async deleteCommunityPhoto(photoId: string) {
    const res = await this.client.delete(`/admin/community-photos/${photoId}`);
    return res.data;
  }

  async updateAdmin(adminId: string, data: Record<string, unknown>) {
    const res = await this.client.patch(`/admin/admins/${adminId}`, data);
    return res.data;
  }

  async deactivateAdmin(adminId: string) {
    const res = await this.client.delete(`/admin/admins/${adminId}`);
    return res.data;
  }

  async getRevenueReport(params?: { batch_id?: string; date_from?: string; date_to?: string }) {
    const res = await this.client.get('/admin/revenue', { params });
    return res.data;
  }

  async updateStudentAccessStatus(studentId: string, access_status: 'active' | 'inactive') {
    const res = await this.client.patch(`/admin/students/${studentId}/access-status`, {
      access_status,
    });
    return res.data;
  }

  async updateStudentPlacement(studentId: string, is_placed: boolean) {
    const res = await this.client.patch(`/admin/students/${studentId}/placement`, {
      is_placed,
    });
    return res.data;
  }

  async syncBatchToDisha(batchId: string, force = false) {
    const res = await this.client.post(`/admin/batches/${batchId}/sync-disha`, null, {
      params: force ? { force: true } : undefined,
    });
    return res.data;
  }

  async syncPendingBatchesToDisha() {
    const res = await this.client.post('/admin/batches/sync-disha-pending');
    return res.data;
  }

  async getAdminClasses(params?: { batch_id?: string; filter?: string }) {
    const res = await this.client.get('/admin/classes', { params });
    return res.data;
  }

  async getAdminClassDetail(classId: string) {
    const res = await this.client.get(`/admin/classes/${classId}`);
    return res.data;
  }

  async createClass(data: Record<string, unknown>) {
    const res = await this.client.post('/admin/classes', data);
    return res.data;
  }

  async createRecurringClasses(data: Record<string, unknown>) {
    const res = await this.client.post('/admin/classes/recurring', data);
    return res.data as {
      created_count: number;
      skipped_count: number;
      classes: Record<string, unknown>[];
    };
  }

  async updateClass(classId: string, data: Record<string, unknown>) {
    const res = await this.client.patch(`/admin/classes/${classId}`, data);
    return res.data;
  }

  async deleteClass(classId: string) {
    const res = await this.client.delete(`/admin/classes/${classId}`);
    return res.data;
  }

  async getAttendanceSummary(batchId?: string) {
    const res = await this.client.get('/admin/attendance/summary', {
      params: batchId ? { batch_id: batchId } : undefined,
    });
    return res.data as {
      average_attendance_percentage: number;
      total_classes_done: number;
      total_attended: number;
      total_missed: number;
    };
  }

  async updateClassAttendance(classId: string, presentStudentIds: string[]) {
    const res = await this.client.put(`/admin/classes/${classId}/attendance`, {
      present_student_ids: presentStudentIds,
    });
    return res.data;
  }

  async getStudentClasses(filter?: string) {
    const res = await this.client.get('/students/me/classes', {
      params: filter ? { filter } : undefined,
    });
    return res.data;
  }

  async getStudentAttendanceSummary() {
    const res = await this.client.get('/students/me/attendance/summary');
    return res.data as {
      average_attendance_percentage: number;
      total_classes_done: number;
      total_attended: number;
      total_missed: number;
    };
  }

  async joinClass(classId: string) {
    const res = await this.client.post(`/students/me/classes/${classId}/join`);
    return res.data;
  }

  async getAdminMockInterviews(batchId?: string) {
    const res = await this.client.get('/admin/mock-interviews', {
      params: batchId ? { batch_id: batchId } : undefined,
    });
    return res.data;
  }

  async getAdminMockInterview(interviewId: string) {
    const res = await this.client.get(`/admin/mock-interviews/${interviewId}`);
    return res.data;
  }

  async createMockInterview(data: Record<string, unknown>) {
    const res = await this.client.post('/admin/mock-interviews', data);
    return res.data;
  }

  async assignMockInterviewBatches(interviewId: string, batchIds: string[]) {
    const res = await this.client.put(`/admin/mock-interviews/${interviewId}/batches`, {
      batch_ids: batchIds,
    });
    return res.data;
  }

  async updateMockInterview(interviewId: string, data: Record<string, unknown>) {
    const res = await this.client.patch(`/admin/mock-interviews/${interviewId}`, data);
    return res.data;
  }

  async deleteMockInterview(interviewId: string) {
    await this.client.delete(`/admin/mock-interviews/${interviewId}`);
  }

  async generateMockInterviewQuestions(interviewId: string) {
    const res = await this.client.post(`/admin/mock-interviews/${interviewId}/generate`);
    return res.data;
  }

  async publishMockInterview(interviewId: string) {
    const res = await this.client.post(`/admin/mock-interviews/${interviewId}/publish`);
    return res.data;
  }

  async unpublishMockInterview(interviewId: string) {
    const res = await this.client.post(`/admin/mock-interviews/${interviewId}/unpublish`);
    return res.data;
  }

  async updateMockInterviewQuestion(interviewId: string, questionId: string, data: Record<string, unknown>) {
    const res = await this.client.patch(
      `/admin/mock-interviews/${interviewId}/questions/${questionId}`,
      data,
    );
    return res.data;
  }

  async deleteMockInterviewQuestion(interviewId: string, questionId: string) {
    await this.client.delete(`/admin/mock-interviews/${interviewId}/questions/${questionId}`);
  }

  async regenerateMockInterviewQuestion(interviewId: string, questionId: string) {
    const res = await this.client.post(
      `/admin/mock-interviews/${interviewId}/questions/${questionId}/regenerate`,
    );
    return res.data;
  }

  async getStudentMockInterviews() {
    const res = await this.client.get('/students/me/mock-interviews');
    return res.data;
  }

  async startMockInterview(interviewId: string) {
    const res = await this.client.post(`/students/me/mock-interviews/${interviewId}/sessions`);
    return res.data;
  }

  async getMockInterviewSessions() {
    const res = await this.client.get('/students/me/mock-interview-sessions');
    return res.data;
  }

  async getMockInterviewReport(sessionId: string) {
    const res = await this.client.get(`/students/me/mock-interview-sessions/${sessionId}/report`);
    return res.data;
  }

  async getAdminAssessments(batchId?: string) {
    const res = await this.client.get('/admin/assessments/list', {
      params: batchId ? { batch_id: batchId } : undefined,
    });
    return res.data;
  }

  async getAssessmentManagement(params?: {
    search?: string;
    source?: string;
    visibility?: string;
    results_status?: string;
    include_removed?: boolean;
    skip?: number;
    limit?: number;
  }) {
    const res = await this.client.get('/admin/assessments/management', { params });
    return res.data as {
      items: Record<string, unknown>[];
      total: number;
      skip: number;
      limit: number;
    };
  }

  async getAssessmentManagementDetail(assessmentId: string) {
    const res = await this.client.get(`/admin/assessments/management/${assessmentId}`);
    return res.data;
  }

  async setAssessmentVisibility(assessmentId: string, isVisible: boolean) {
    const res = await this.client.patch(`/admin/assessments/management/${assessmentId}/visibility`, {
      is_visible: isVisible,
    });
    return res.data;
  }

  async softRemoveAssessment(assessmentId: string) {
    const res = await this.client.delete(`/admin/assessments/management/${assessmentId}`);
    return res.data;
  }

  async getAssessmentManagementResults(assessmentId: string) {
    const res = await this.client.get(`/admin/assessments/management/${assessmentId}/results`);
    return res.data;
  }

  async publishAssessmentResults(assessmentId: string) {
    const res = await this.client.post(`/admin/assessments/management/${assessmentId}/publish-results`);
    return res.data;
  }

  async unpublishAssessmentResults(assessmentId: string) {
    const res = await this.client.post(`/admin/assessments/management/${assessmentId}/unpublish-results`);
    return res.data;
  }

  async createAssessment(data: Record<string, unknown>) {
    const res = await this.client.post('/admin/assessments/create', data);
    return res.data;
  }

  async updateAssessment(assessmentId: string, data: Record<string, unknown>) {
    const res = await this.client.patch(`/admin/assessments/${assessmentId}`, data);
    return res.data;
  }

  async getAssessment(assessmentId: string) {
    return this.getAdminAssessmentDetail(assessmentId);
  }

  async getAdminAssessmentDetail(assessmentId: string) {
    const res = await this.client.get(`/admin/assessments/${assessmentId}`);
    return res.data;
  }

  async getAssessmentStats(assessmentId: string) {
    const res = await this.client.get(`/admin/assessments/${assessmentId}/stats`);
    return res.data;
  }

  async getAssessmentAttempts(assessmentId: string) {
    const res = await this.client.get(`/admin/assessments/${assessmentId}/attempts`);
    return res.data;
  }

  async pullSolviqResults(assessmentId: string) {
    const res = await this.client.post(`/admin/assessments/${assessmentId}/pull-solviq-results`);
    return res.data;
  }

  async syncAssessmentToSolviq(assessmentId: string) {
    const res = await this.client.post(`/admin/assessments/${assessmentId}/sync-solviq`);
    return res.data;
  }

  async deleteAssessment(assessmentId: string) {
    const res = await this.client.delete(`/admin/assessments/${assessmentId}`);
    return res.data;
  }

  async getStudentAssessments() {
    const res = await this.client.get('/students/me/assessments');
    return res.data;
  }

  async getStudentAssessmentResult(assessmentId: string) {
    const res = await this.client.get(`/students/me/assessments/${assessmentId}/result`);
    return res.data;
  }

  async getStudentEvents(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    category?: string;
  }) {
    const res = await this.client.get('/students/me/events', {
      params: {
        page: params?.page,
        limit: params?.limit,
        search: params?.search || undefined,
        status: params?.status || undefined,
        category: params?.category || undefined,
      },
    });
    return res.data;
  }

  async getStudentUpcomingEvents(limit = 5) {
    const res = await this.client.get('/students/me/events/upcoming', {
      params: { limit },
    });
    return res.data;
  }

  async getStudentEvent(slug: string) {
    const res = await this.client.get(`/students/me/events/${encodeURIComponent(slug)}`);
    return res.data;
  }

  async getStudentExam(assessmentId: string) {
    const res = await this.client.get(`/students/me/assessments/${assessmentId}/exam`);
    return res.data;
  }

  async getAssessmentEligibility(assessmentId: string) {
    try {
      const res = await this.client.get(`/assessments/${assessmentId}/my-eligibility`);
      return res.data;
    } catch {
      const res = await this.client.get(`/students/me/assessments/${assessmentId}/eligibility`);
      return res.data;
    }
  }

  async generateAssessmentToken(
    assessmentId: string,
    body?: { student_id?: string; expires_in_minutes?: number }
  ) {
    try {
      const res = await this.client.post(`/assessments/${assessmentId}/token`, body || {});
      return res.data;
    } catch (tokenError) {
      // Compatibility fallback for older backends that only expose /start.
      // Prefer the fallback error when both fail so the UI can map status/detail.
      try {
        return await this.startAssessment(assessmentId);
      } catch (startError) {
        throw startError || tokenError;
      }
    }
  }

  async startAssessment(assessmentId: string) {
    const res = await this.client.post(`/students/me/assessments/${assessmentId}/start`);
    return res.data;
  }

  async getPublicAssessment(assessmentId: string) {
    const res = await this.client.get(`/assessments/public/${assessmentId}`);
    return res.data;
  }

  async get<T = unknown>(path: string): Promise<T> {
    const res = await this.client.get(path);
    return res.data;
  }

  async post<T = unknown>(path: string, data?: unknown): Promise<T> {
    const res = await this.client.post(path, data);
    return res.data;
  }
}

export const api = new ApiClient();
export const apiClient = api;
