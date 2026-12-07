// Demo seed data + default settings used on first load.
// Secrets and company details come from the private src/config.js file.
import { APP_CONFIG } from '../appConfig.js'

export const DEFAULT_SETTINGS = {
  groqApiKey: APP_CONFIG.groq.apiKey,
  groqModel: APP_CONFIG.groq.model,
  temperature: 0.3,
  maxTokens: 2000,
  hfToken: APP_CONFIG.huggingface.token,
  hfModel: APP_CONFIG.huggingface.model,
  emailjs: { ...APP_CONFIG.emailjs },
  scoringWeights: {
    skills_match: 30,
    experience_relevance: 25,
    education_fit: 15,
    cultural_indicators: 10,
    communication_quality: 10,
    leadership_signals: 10,
  },
  thresholds: {
    autoReject: 30,
    autoFlag: 85,
  },
  company: { ...APP_CONFIG.company },
  _demo: false,
}

const today = new Date('2026-06-23')
function daysAgo(n) {
  const d = new Date(today)
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

// Company hires for Trading, Finance, Sales and HR. Uploaded CVs are Trader,
// Finance and Sales candidates.
export const DUMMY_JOBS = [
  {
    id: 'JOB-001',
    title: 'Equity Trader',
    department: 'Trading',
    requiredSkills: ['Equity Trading', 'Risk Management', 'Technical Analysis', 'Bloomberg Terminal', 'Derivatives', 'Market Making'],
    minExperience: 3,
    description:
      'We are hiring an Equity Trader to execute and manage trades across equity and derivative markets. You will analyse market data, manage risk in real time, build trading strategies, and work closely with research. Strong grasp of technical analysis, derivatives, and tools like the Bloomberg Terminal required.',
    jdEmbedded: true,
    status: 'Active',
    createdDate: daysAgo(20),
    cvCount: 3,
  },
  {
    id: 'JOB-002',
    title: 'Finance Analyst',
    department: 'Finance',
    requiredSkills: ['Financial Modeling', 'Valuation', 'Excel', 'FP&A', 'Accounting', 'SQL'],
    minExperience: 2,
    description:
      'Join our finance team as a Finance Analyst. You will build financial models, run valuations, own FP&A reporting, and partner with leadership on budgeting and forecasting. Strong Excel/financial-modeling skills and a solid accounting foundation are essential.',
    jdEmbedded: true,
    status: 'Active',
    createdDate: daysAgo(15),
    cvCount: 2,
  },
  {
    id: 'JOB-003',
    title: 'Sales Executive',
    department: 'Sales',
    requiredSkills: ['B2B Sales', 'CRM', 'Negotiation', 'Lead Generation', 'Pipeline Management', 'Account Management'],
    minExperience: 2,
    description:
      'We are looking for a Sales Executive to drive new business. You will own the full sales cycle — prospecting, lead generation, negotiation, and closing — while managing your pipeline in CRM and growing key accounts. A proven B2B sales track record with strong negotiation skills is required.',
    jdEmbedded: true,
    status: 'Active',
    createdDate: daysAgo(12),
    cvCount: 3,
  },
  {
    id: 'JOB-004',
    title: 'HR Manager',
    department: 'HR',
    requiredSkills: ['Recruitment', 'Employee Relations', 'Onboarding', 'HRIS', 'Payroll', 'Talent Management'],
    minExperience: 4,
    description:
      'We are hiring an HR Manager to lead recruitment, onboarding, and employee relations. You will own the hiring pipeline, manage HRIS and payroll coordination, and drive talent-management initiatives across the company.',
    jdEmbedded: true,
    status: 'Active',
    createdDate: daysAgo(8),
    cvCount: 0,
  },
]

function mkScores(a, b, c, d, e, f) {
  return {
    skills_match: a,
    experience_relevance: b,
    education_fit: c,
    cultural_indicators: d,
    communication_quality: e,
    leadership_signals: f,
  }
}

export const DUMMY_CANDIDATES = [
  // ---- Trading ----------------------------------------------------------
  {
    id: 'CAND-001',
    name: 'Rohan Kapoor',
    email: 'rohan.kapoor@email.com',
    phone: '+91 98765 43210',
    appliedRole: 'Equity Trader',
    jobId: 'JOB-001',
    matchScore: 88,
    scores: mkScores(9, 9, 8, 8, 9, 8),
    reasoning: {
      skills_match: 'Strong equity + derivatives trading with Bloomberg and risk tooling.',
      experience_relevance: '6 years on a live equities desk.',
      education_fit: 'B.Com + CFA Level III.',
      cultural_indicators: 'Disciplined, process-driven risk mindset.',
      communication_quality: 'Clear, quantified P&L impact in CV.',
      leadership_signals: 'Mentored two junior traders.',
    },
    skillsFound: ['Equity Trading', 'Derivatives', 'Risk Management', 'Bloomberg Terminal', 'Technical Analysis'],
    skillsMissing: ['Market Making (limited)'],
    summary:
      'Rohan is a strong equities trader with 6 years on a live desk and a CFA. His risk discipline and derivatives experience map directly to the role. A clear Strong Hire to advance to interview.',
    recommendation: 'Strong Hire',
    confidence: 91,
    strengths: ['6 yrs live equities desk', 'CFA Level III', 'Strong risk discipline'],
    weaknesses: ['Limited market-making', 'No algo/quant background', 'Single-asset focus'],
    interviewQuestions: [
      'Walk through a trade where your risk management prevented a major loss.',
      'How do you build conviction on a directional equity position?',
      'Describe your experience with derivatives hedging strategies.',
    ],
    status: 'Accepted',
    appliedDate: daysAgo(6),
    decisionDate: daysAgo(4),
    emailSent: true,
    jobFamily: 'Trading',
    rawText: 'Rohan Kapoor — Equity Trader, 6 years live desk, derivatives, Bloomberg, CFA Level III, B.Com...',
  },
  {
    id: 'CAND-002',
    name: 'Aisha Khan',
    email: 'aisha.khan@email.com',
    phone: '+971 50 123 4567',
    appliedRole: 'Equity Trader',
    jobId: 'JOB-001',
    matchScore: 66,
    scores: mkScores(7, 6, 7, 6, 7, 5),
    reasoning: {
      skills_match: 'Good technical analysis, lighter on derivatives.',
      experience_relevance: '3 years, mostly cash equities.',
      education_fit: 'MBA Finance.',
      cultural_indicators: 'Collaborative research approach.',
      communication_quality: 'Well-structured CV.',
      leadership_signals: 'Limited.',
    },
    skillsFound: ['Equity Trading', 'Technical Analysis', 'Bloomberg Terminal'],
    skillsMissing: ['Derivatives', 'Market Making', 'Risk Management depth'],
    summary:
      'Aisha is a capable cash-equities trader with solid technical analysis but limited derivatives and risk depth. Worth considering for a junior-to-mid desk seat.',
    recommendation: 'Consider',
    confidence: 63,
    strengths: ['Strong technical analysis', 'MBA Finance', 'Research-driven'],
    weaknesses: ['Thin derivatives experience', 'Limited risk depth', 'No leadership history'],
    interviewQuestions: [
      'How would you extend your cash-equities approach to options?',
      'Describe your real-time risk management process.',
      'Talk about a market call you got wrong and what you learned.',
    ],
    status: 'Pending',
    appliedDate: daysAgo(3),
    decisionDate: '',
    emailSent: false,
    jobFamily: 'Trading',
    rawText: 'Aisha Khan — Cash equities trader, 3 years, technical analysis, Bloomberg, MBA Finance...',
  },
  {
    id: 'CAND-003',
    name: 'Daniel Wu',
    email: 'daniel.wu@email.com',
    phone: '+65 8123 4567',
    appliedRole: 'Equity Trader',
    jobId: 'JOB-001',
    matchScore: 38,
    scores: mkScores(4, 3, 5, 5, 6, 3),
    reasoning: {
      skills_match: 'Retail trading only; no professional desk experience.',
      experience_relevance: '1 year, self-directed.',
      education_fit: 'BSc Economics.',
      cultural_indicators: 'Motivated.',
      communication_quality: 'Average CV.',
      leadership_signals: 'None.',
    },
    skillsFound: ['Technical Analysis'],
    skillsMissing: ['Equity Trading (professional)', 'Derivatives', 'Risk Management', 'Bloomberg Terminal'],
    summary:
      'Daniel has retail trading enthusiasm but no professional desk or risk experience and falls short of the bar. Not a fit for this role right now. Encourage an analyst/intern path.',
    recommendation: 'Reject',
    confidence: 76,
    strengths: ['Self-taught technical analysis', 'Strong motivation', 'Economics fundamentals'],
    weaknesses: ['No professional desk experience', 'No risk/derivatives exposure', 'Below experience bar'],
    interviewQuestions: [
      'What is the difference between retail and institutional risk management?',
      'How would you size a position on a professional desk?',
      'Why do you want to move from self-directed to institutional trading?',
    ],
    status: 'Rejected',
    appliedDate: daysAgo(5),
    decisionDate: daysAgo(2),
    emailSent: true,
    jobFamily: 'Trading',
    rawText: 'Daniel Wu — Self-directed retail trader, 1 year, technical analysis, BSc Economics...',
  },
  // ---- Finance ----------------------------------------------------------
  {
    id: 'CAND-004',
    name: 'Neha Verma',
    email: 'neha.verma@email.com',
    phone: '+91 99887 76655',
    appliedRole: 'Finance Analyst',
    jobId: 'JOB-002',
    matchScore: 85,
    scores: mkScores(9, 8, 9, 8, 8, 7),
    reasoning: {
      skills_match: 'Financial modeling, valuation, FP&A all strong.',
      experience_relevance: '4 years in corporate FP&A.',
      education_fit: 'MBA Finance + CA Inter.',
      cultural_indicators: 'Detail-oriented, stakeholder-focused.',
      communication_quality: 'Polished, insight-driven CV.',
      leadership_signals: 'Led budgeting cycle for a business unit.',
    },
    skillsFound: ['Financial Modeling', 'Valuation', 'FP&A', 'Excel', 'Accounting'],
    skillsMissing: ['SQL (basic)'],
    summary:
      'Neha is an excellent finance analyst with strong modeling, valuation, and FP&A coverage and 4 years of corporate experience. She owns budgeting end-to-end. Strong Hire.',
    recommendation: 'Strong Hire',
    confidence: 88,
    strengths: ['Full FP&A toolkit', 'MBA + CA Inter', 'Owned budgeting cycle'],
    weaknesses: ['Basic SQL', 'No equity-research exposure', 'Limited automation/Python'],
    interviewQuestions: [
      'Walk through a three-statement model you built from scratch.',
      'How do you approach a DCF valuation for a high-growth company?',
      'Describe a forecast that changed a leadership decision.',
    ],
    status: 'Accepted',
    appliedDate: daysAgo(4),
    decisionDate: daysAgo(2),
    emailSent: false,
    jobFamily: 'Finance',
    rawText: 'Neha Verma — Finance Analyst, 4 years FP&A, financial modeling, valuation, MBA Finance, CA Inter...',
  },
  {
    id: 'CAND-005',
    name: 'Carlos Mendez',
    email: 'carlos.mendez@email.com',
    phone: '+34 612 345 678',
    appliedRole: 'Finance Analyst',
    jobId: 'JOB-002',
    matchScore: 58,
    scores: mkScores(6, 6, 6, 6, 6, 5),
    reasoning: {
      skills_match: 'Accounting strong, modeling lighter.',
      experience_relevance: '3 years, mostly accounting/audit.',
      education_fit: 'BBA Accounting.',
      cultural_indicators: 'Reliable, methodical.',
      communication_quality: 'Clear but generic CV.',
      leadership_signals: 'Limited.',
    },
    skillsFound: ['Accounting', 'Excel'],
    skillsMissing: ['Financial Modeling', 'Valuation', 'FP&A'],
    summary:
      'Carlos brings a solid accounting and audit background but is lighter on modeling, valuation, and FP&A for an analyst role. Borderline — consider for a junior or accounting-leaning seat.',
    recommendation: 'Consider',
    confidence: 57,
    strengths: ['Strong accounting fundamentals', 'Audit rigor', 'Reliable executor'],
    weaknesses: ['Limited modeling', 'No valuation work', 'No FP&A ownership'],
    interviewQuestions: [
      'How would you transition from audit into FP&A and modeling?',
      'Build the logic for a revenue forecast from these assumptions.',
      'Tell us about the most complex reconciliation you handled.',
    ],
    status: 'Pending',
    appliedDate: daysAgo(2),
    decisionDate: '',
    emailSent: false,
    jobFamily: 'Finance',
    rawText: 'Carlos Mendez — Accountant/Auditor, 3 years, accounting, Excel, BBA Accounting...',
  },
  // ---- Sales ------------------------------------------------------------
  {
    id: 'CAND-006',
    name: 'Priya Desai',
    email: 'priya.desai@email.com',
    phone: '+91 90123 45678',
    appliedRole: 'Sales Executive',
    jobId: 'JOB-003',
    matchScore: 82,
    scores: mkScores(8, 8, 7, 8, 9, 8),
    reasoning: {
      skills_match: 'B2B sales, CRM, negotiation all present.',
      experience_relevance: '5 years in B2B SaaS sales.',
      education_fit: 'BBA + sales certifications.',
      cultural_indicators: 'High-energy, customer-first.',
      communication_quality: 'Persuasive, metrics-driven CV.',
      leadership_signals: 'Mentored SDRs, consistent quota beats.',
    },
    skillsFound: ['B2B Sales', 'CRM', 'Negotiation', 'Pipeline Management', 'Account Management'],
    skillsMissing: ['Lead Generation (light)'],
    summary:
      'Priya is a strong B2B sales executive with 5 years of SaaS quota attainment and solid CRM and negotiation skills. She mentors SDRs and consistently beats target. Strong candidate to advance.',
    recommendation: 'Strong Hire',
    confidence: 84,
    strengths: ['5 yrs B2B quota beats', 'Strong negotiation', 'Mentors SDRs'],
    weaknesses: ['Lighter outbound prospecting', 'Single-industry focus', 'No enterprise deals >$1M'],
    interviewQuestions: [
      'Walk me through your largest closed deal and the negotiation.',
      'How do you manage and prioritise a 40-deal pipeline?',
      'Describe how you would build outbound lead generation from scratch.',
    ],
    status: 'Pending',
    appliedDate: daysAgo(2),
    decisionDate: '',
    emailSent: false,
    jobFamily: 'Sales',
    rawText: 'Priya Desai — B2B SaaS Sales Executive, 5 years, CRM, negotiation, quota beats, BBA...',
  },
  {
    id: 'CAND-007',
    name: "James O'Brien",
    email: 'james.obrien@email.com',
    phone: '+44 7700 900123',
    appliedRole: 'Sales Executive',
    jobId: 'JOB-003',
    matchScore: 54,
    scores: mkScores(6, 5, 6, 6, 6, 5),
    reasoning: {
      skills_match: 'Retail sales strong, B2B lighter.',
      experience_relevance: '3 years, mostly retail/B2C.',
      education_fit: 'BA Business.',
      cultural_indicators: 'Personable, resilient.',
      communication_quality: 'Good rapport in CV.',
      leadership_signals: 'Shift-lead experience.',
    },
    skillsFound: ['Negotiation', 'Account Management'],
    skillsMissing: ['B2B Sales', 'CRM', 'Pipeline Management'],
    summary:
      'James has strong B2C sales instincts and resilience but limited B2B pipeline and CRM experience for this role. Borderline — consider with ramp support or for an SDR track.',
    recommendation: 'Consider',
    confidence: 55,
    strengths: ['Natural rapport-building', 'Resilient closer', 'Shift-lead experience'],
    weaknesses: ['Limited B2B experience', 'No CRM/pipeline discipline', 'Below experience bar'],
    interviewQuestions: [
      'How would you adapt your B2C approach to a 3-month B2B sales cycle?',
      'How do you keep a CRM pipeline accurate and forecastable?',
      'Tell me about a deal you saved after it nearly fell through.',
    ],
    status: 'Pending',
    appliedDate: daysAgo(1),
    decisionDate: '',
    emailSent: false,
    jobFamily: 'Sales',
    rawText: "James O'Brien — Retail/B2C Sales, 3 years, negotiation, account management, BA Business...",
  },
  {
    id: 'CAND-008',
    name: 'Tom Becker',
    email: 'tom.becker@email.com',
    phone: '+49 151 23456789',
    appliedRole: 'Sales Executive',
    jobId: 'JOB-003',
    matchScore: 30,
    scores: mkScores(3, 3, 4, 4, 5, 2),
    reasoning: {
      skills_match: 'Customer support background, not sales.',
      experience_relevance: '1 year, support role.',
      education_fit: 'Diploma.',
      cultural_indicators: 'Customer-friendly.',
      communication_quality: 'Basic CV.',
      leadership_signals: 'None.',
    },
    skillsFound: ['Account Management'],
    skillsMissing: ['B2B Sales', 'CRM', 'Negotiation', 'Lead Generation', 'Pipeline Management'],
    summary:
      'Tom comes from customer support with no quota-carrying sales experience and falls below the threshold for this role. Suggest an SDR or support path. Not a fit currently.',
    recommendation: 'Reject',
    confidence: 80,
    strengths: ['Customer empathy', 'Eager to learn sales', 'Reliable'],
    weaknesses: ['No quota-carrying experience', 'No CRM/pipeline skills', 'Very junior'],
    interviewQuestions: [
      'What attracts you to a quota-carrying sales role?',
      'How would you handle a prospect who goes silent for two weeks?',
      'Describe a time you turned an unhappy customer into a promoter.',
    ],
    status: 'Rejected',
    appliedDate: daysAgo(3),
    decisionDate: daysAgo(1),
    emailSent: false,
    jobFamily: 'Sales',
    rawText: 'Tom Becker — Customer Support Associate, 1 year, account management, Diploma...',
  },
]

export const DUMMY_EMAIL_LOGS = [
  {
    id: 'EML-001',
    candidateId: 'CAND-001',
    name: 'Rohan Kapoor',
    email: 'rohan.kapoor@email.com',
    type: 'acceptance',
    subject: 'Great news about your Equity Trader application',
    sentAt: daysAgo(4) + ' 10:24',
    status: 'Sent',
    error: '',
  },
  {
    id: 'EML-002',
    candidateId: 'CAND-003',
    name: 'Daniel Wu',
    email: 'daniel.wu@email.com',
    type: 'rejection',
    subject: 'Update on your Equity Trader application',
    sentAt: daysAgo(2) + ' 16:05',
    status: 'Sent',
    error: '',
  },
]

export function makePipelineLogs() {
  const logs = []
  const nodes = ['extractor', 'entity_extraction', 'embedding', 'rag_retrieval', 'scoring', 'recommendation', 'email_draft']
  const baseTimings = [320, 1450, 880, 120, 1980, 1620, 1340]
  ;['CAND-001', 'CAND-004', 'CAND-006'].forEach((cid, ci) => {
    nodes.forEach((node, i) => {
      logs.push({
        id: `PLG-${ci}-${i}`,
        candidateId: cid,
        node,
        status: 'done',
        duration: baseTimings[i] + Math.round((Math.random() - 0.5) * 200),
        error: '',
        timestamp: daysAgo(6 - ci) + ` 09:${10 + i}:00`,
      })
    })
  })
  return logs
}

// 30 days of average-score trend + 7 days of CV volume, for charts.
export function makeHistory() {
  const trend = []
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    trend.push({
      date: d.toISOString().slice(5, 10),
      avgScore: Math.round(58 + Math.sin(i / 4) * 10 + Math.random() * 6),
    })
  }
  const perDay = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    perDay.push({
      day: d.toLocaleDateString('en', { weekday: 'short' }),
      cvs: Math.round(4 + Math.random() * 12),
    })
  }
  return { trend, perDay }
}

export function buildInitialActivity() {
  return [
    { id: 1, type: 'accept', text: 'Rohan Kapoor accepted for Equity Trader', time: daysAgo(4) + ' 10:24' },
    { id: 2, type: 'reject', text: 'Daniel Wu rejected for Equity Trader', time: daysAgo(2) + ' 16:05' },
    { id: 3, type: 'analyze', text: 'Priya Desai analysis complete — score 82', time: daysAgo(1) + ' 11:02' },
    { id: 4, type: 'analyze', text: 'Neha Verma analysis complete — score 85', time: daysAgo(2) + ' 14:30' },
    { id: 5, type: 'accept', text: 'Neha Verma accepted for Finance Analyst', time: daysAgo(2) + ' 09:15' },
  ]
}
