import { SAMPLE_EXAMS } from '../fixtures/examsData';

const DIRECT_APPLY_PORTALS: Record<string, string> = {
  'upsc-cse-2026': 'https://upsconline.nic.in',
  'upsc-cse': 'https://upsconline.nic.in',
  'ssc-cgl-2026': 'https://ssc.gov.in',
  'ssc-cgl': 'https://ssc.gov.in',
  'isro-scientist-sc-2026': 'https://www.isro.gov.in/Careers.html',
  'isro-icrb': 'https://www.isro.gov.in/Careers.html',
  'kset-ugc-net-2026': 'https://ugcnet.nta.ac.in',
  'ugc-net / kset': 'https://ugcnet.nta.ac.in',
  'ibps-po-2026': 'https://www.ibps.in',
  'ibps-po': 'https://www.ibps.in',
  'rbi-grade-b-2026': 'https://opportunities.rbi.org.in',
  'rbi-grade-b': 'https://opportunities.rbi.org.in',
  'rrb-ntpc-2026': 'https://www.rrbapply.gov.in',
  'rrb-ntpc': 'https://www.rrbapply.gov.in',
  'kpsc-kas-2026': 'https://kpsc.kar.nic.in',
  'kpsc-kas': 'https://kpsc.kar.nic.in',
};

export interface ApplyUrlSource {
  id?: string;
  code?: string;
  applyUrl?: string;
  officialWebsite?: string;
}

/**
 * Resolves the best direct official application URL for any government exam/job.
 */
export function getDirectApplyUrl(exam?: ApplyUrlSource | null): string {
  if (!exam) return 'https://www.ncs.gov.in';
  if (exam.applyUrl) return exam.applyUrl;

  const idKey = (exam.id || '').trim().toLowerCase();
  const codeKey = (exam.code || '').trim().toLowerCase();

  if (idKey && DIRECT_APPLY_PORTALS[idKey]) {
    return DIRECT_APPLY_PORTALS[idKey];
  }
  if (codeKey && DIRECT_APPLY_PORTALS[codeKey]) {
    return DIRECT_APPLY_PORTALS[codeKey];
  }

  if (exam.officialWebsite) return exam.officialWebsite;

  const matchedFixture = SAMPLE_EXAMS.find(
    (item) =>
      item.id.toLowerCase() === idKey ||
      (codeKey && item.code.toLowerCase() === codeKey)
  );
  return matchedFixture?.applyUrl || matchedFixture?.officialWebsite || 'https://www.ncs.gov.in';
}
