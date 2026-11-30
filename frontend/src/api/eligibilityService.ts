import apiClient from './client';
import { EligibilityQuery, ExamEligibilityResult } from '../types/eligibility';
import { ApiResponse } from '../types/common';

interface EligibilityBatch {
  data: {
    results: Array<{
      exam_code: string;
      exam_title: string;
      conducting_body: string;
      is_eligible: boolean;
      overall_status: string;
      eligibility_score_percentage: number;
      checks: Array<{
        criterion_name: string;
        required_condition: string;
        candidate_value: string;
        passed: boolean | null;
        reason: string;
      }>;
      age_relaxation_applied: string;
      official_source_url: string;
      recommendation: string;
    }>;
  };
}

export const eligibilityService = {
  async checkEligibility(query: EligibilityQuery): Promise<ApiResponse<ExamEligibilityResult[]>> {
    const response = await apiClient.post<EligibilityBatch>('/eligibility/check', {
      age: query.age,
      date_of_birth: query.dateOfBirth,
      category: query.category,
      is_pwd: query.isPwD,
      domicile_state: query.domicileState,
      qualification: query.qualification,
      major_stream: query.stream,
      percentage: query.percentage,
    });
    const data = response.data.data.results.map((result) => ({
      examId: result.exam_code,
      examTitle: result.exam_title,
      conductingBody: result.conducting_body,
      isEligible: result.is_eligible,
      status: result.overall_status,
      officialSourceUrl: result.official_source_url,
      eligibilityPercentage: result.eligibility_score_percentage,
      checks: result.checks.map((check) => ({
        title: check.criterion_name,
        required: check.required_condition,
        candidateValue: check.candidate_value,
        passed: check.passed,
        notes: check.reason,
      })),
      ageRelaxationApplied: result.age_relaxation_applied,
      recommendation: result.recommendation,
    }));
    return { data, success: true, total: data.length };
  },
};
