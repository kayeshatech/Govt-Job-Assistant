import apiClient from './client';
import { StudentProfile, SavedApplication, ApplicationTrackingStatus } from '../types/student';

export function mapBackendSavedExam(raw: any): SavedApplication {
  return {
    id: raw.id,
    examId: raw.exam_slug || raw.exam_id,
    examTitle: raw.exam_title || raw.examTitle || 'Government Examination',
    conductingBody: raw.conducting_body || raw.conductingBody || 'Commission',
    status: (raw.status || 'Draft / Planning') as ApplicationTrackingStatus,
    registrationNumber: raw.registration_number || raw.registrationNumber,
    rollNumber: raw.roll_number || raw.rollNumber,
    applicationDate: raw.application_date || raw.applicationDate,
    examDate: raw.exam_date || raw.examDate,
    notes: raw.notes,
    savedAt: raw.created_at || new Date().toISOString(),
  };
}

function mapProfile(raw: any): StudentProfile {
  return {
    id: raw.id,
    fullName: raw.full_name,
    email: raw.email,
    dateOfBirth: raw.date_of_birth,
    age: raw.age,
    gender: raw.gender,
    category: raw.category,
    domicileState: raw.domicile_state,
    isPwD: Boolean(raw.is_pwd),
    pwdPercentage: raw.pwd_percentage,
    educationLevel: raw.education_level,
    majorStream: raw.major_stream,
    graduationYear: raw.graduation_year,
    graduationPercentage: raw.graduation_percentage,
    targetCategories: raw.target_categories || [],
    targetExams: raw.target_exam_codes || [],
    preferredDailyStudyHours: raw.preferred_daily_study_hours,
    isOnboarded: Boolean(raw.is_onboarded),
    createdAt: raw.created_at || new Date().toISOString(),
  };
}

export const studentService = {
  async fetchProfileFromApi(): Promise<StudentProfile> {
    const response = await apiClient.get('/auth/me', { timeout: 65000 });
    return mapProfile(response.data.data);
  },

  async updateProfile(profile: Partial<StudentProfile>): Promise<StudentProfile> {
    const response = await apiClient.put('/auth/profile', {
      full_name: profile.fullName,
      date_of_birth: profile.dateOfBirth,
      gender: profile.gender,
      category: profile.category,
      domicile_state: profile.domicileState,
      is_pwd: profile.isPwD,
      pwd_percentage: profile.pwdPercentage,
      education_level: profile.educationLevel,
      major_stream: profile.majorStream,
      graduation_year: profile.graduationYear,
      graduation_percentage: profile.graduationPercentage,
      preferred_daily_study_hours: profile.preferredDailyStudyHours,
      is_onboarded: profile.isOnboarded,
      target_categories: profile.targetCategories,
      target_exam_codes: profile.targetExams,
    });
    return mapProfile(response.data.data);
  },

  async fetchSavedApplications(): Promise<SavedApplication[]> {
    const response = await apiClient.get('/saved-exams');
    return response.data.data.map(mapBackendSavedExam);
  },

  async saveApplication(examId: string): Promise<SavedApplication> {
    const response = await apiClient.post('/saved-exams', { exam_id: examId });
    return mapBackendSavedExam(response.data.data);
  },

  async updateApplication(id: string, status: ApplicationTrackingStatus, notes?: string): Promise<SavedApplication> {
    const response = await apiClient.put(`/saved-exams/${id}`, { status, notes });
    return mapBackendSavedExam(response.data.data);
  },

  async removeApplication(id: string): Promise<void> {
    await apiClient.delete(`/saved-exams/${id}`);
  },
};
