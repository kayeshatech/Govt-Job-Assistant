import { SAMPLE_EXAMS } from './examsData';
import { EligibilityCriterionCheck, EligibilityQuery, ExamEligibilityResult } from '../types/eligibility';

// Selected 2026 routes with an age band and a general degree requirement.
const rules = [
  {
    id: 'ssc-cgl-2026', minimumAge: 18, upperAgeLimit: 30, cutoff: '2026-08-01',
    source: 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf',
  },
  {
    id: 'ibps-po-2026', minimumAge: 20, upperAgeLimit: 30, cutoff: '2026-07-01',
    source: 'https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf',
  },
  {
    id: 'upsc-cse-2026', minimumAge: 21, upperAgeLimit: 32, cutoff: '2026-08-01',
    source: 'https://www.upsc.gov.in/uploads/2026/05/Civil-Services-Preliminary-Examination-2026-Notice-E.pdf',
  },
];

export function screenDemoProfile(query: EligibilityQuery): ExamEligibilityResult[] {
  const birthDate = query.dateOfBirth;
  const categoryRelaxation = ['SC', 'ST'].includes(query.category) ? 5
    : query.category === 'OBC-NCL' ? 3 : 0;
  const relaxation = categoryRelaxation + (query.isPwD ? 10 : 0);
  const relaxationText = relaxation ? `+${relaxation} years in this snapshot` : 'Standard age limit';
  const hasDegree = /^(Bachelor|Master|Ph\.D)/.test(query.qualification);

  return rules.flatMap(({ id, minimumAge, upperAgeLimit, cutoff, source }) => {
    const exam = SAMPLE_EXAMS.find((entry) => entry.id === id);
    if (!exam) return [];
    const age = birthDate
      ? Number(cutoff.slice(0, 4)) - Number(birthDate.slice(0, 4)) -
        Number(cutoff.slice(5) < birthDate.slice(5))
      : query.age;
    const upperAge = upperAgeLimit + relaxation;
    const agePassed = age === undefined ? null : age >= minimumAge && age < upperAge;
    const checks: EligibilityCriterionCheck[] = [
      {
        title: 'Age',
        required: `At least ${minimumAge} and under ${upperAge} years on ${cutoff} (${relaxationText})`,
        candidateValue: age === undefined ? 'Age unavailable' : `${age} years${birthDate ? '' : ' (entered age)'}`,
        passed: agePassed,
        notes: agePassed ? 'Within the snapshot age range.' : 'Check the age range and cutoff date.',
      },
      {
        title: 'Education',
        required: 'Completed bachelor’s degree or higher',
        candidateValue: [query.qualification, query.stream].filter(Boolean).join(' · '),
        passed: query.qualification ? hasDegree : null,
        notes: 'The demo checks degree level. Post-specific subjects and qualification dates are checked in the notice.',
      },
    ];
    const passed = checks.filter((check) => check.passed === true).length;
    const isEligible = passed === checks.length;
    return [{
      examId: id,
      examTitle: exam.title,
      conductingBody: exam.conductingBody,
      isEligible,
      status: isEligible ? 'Meets demo criteria' : checks.some((check) => check.passed === false)
        ? 'Does not meet demo criteria' : 'More profile information needed',
      officialSourceUrl: source,
      eligibilityPercentage: Math.round(100 * passed / checks.length),
      checks,
      ageRelaxationApplied: relaxationText,
      recommendation: 'This is a preliminary age and degree screening. Check the official notice for post-specific requirements.',
    }];
  }).sort((a, b) => b.eligibilityPercentage - a.eligibilityPercentage);
}
