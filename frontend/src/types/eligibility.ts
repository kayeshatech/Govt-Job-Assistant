import { ReservationCategory } from './student';

export interface EligibilityQuery {
  age?: number;
  dateOfBirth?: string;
  category: ReservationCategory;
  qualification: string;
  percentage: number | null;
  domicileState: string;
  isPwD: boolean;
  stream: string;
}

export interface EligibilityCriterionCheck {
  title: string;
  required: string;
  candidateValue: string;
  passed: boolean | null;
  notes?: string;
}

export interface ExamEligibilityResult {
  examId: string;
  examTitle: string;
  conductingBody: string;
  isEligible: boolean;
  status: string;
  officialSourceUrl: string;
  eligibilityPercentage: number; // 0 - 100 score
  checks: EligibilityCriterionCheck[];
  ageRelaxationApplied: string;
  recommendation: string;
}
