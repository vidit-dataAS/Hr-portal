// Excel (.xlsx) read/write as the persistent database, via SheetJS.

import * as XLSX from 'xlsx'

export const REQUIRED_SHEETS = ['Candidates', 'Jobs', 'Email_Log', 'Pipeline_Logs']

const CANDIDATE_COLUMNS = [
  'ID', 'Name', 'Email', 'Phone', 'Applied_Role', 'Job_ID', 'Match_Score',
  'Skills_Match', 'Experience_Score', 'Education_Score', 'Culture_Score',
  'Communication_Score', 'Leadership_Score', 'Skills_Found', 'Skills_Missing',
  'AI_Summary', 'Recommendation', 'Interview_Q1', 'Interview_Q2', 'Interview_Q3',
  'Status', 'Applied_Date', 'Decision_Date', 'Email_Sent', 'HF_Job_Family', 'Raw_CV_Text',
]

function candidateToRow(c) {
  const s = c.scores || {}
  const q = c.interviewQuestions || []
  return {
    ID: c.id,
    Name: c.name,
    Email: c.email,
    Phone: c.phone,
    Applied_Role: c.appliedRole,
    Job_ID: c.jobId,
    Match_Score: c.matchScore,
    Skills_Match: s.skills_match,
    Experience_Score: s.experience_relevance,
    Education_Score: s.education_fit,
    Culture_Score: s.cultural_indicators,
    Communication_Score: s.communication_quality,
    Leadership_Score: s.leadership_signals,
    Skills_Found: (c.skillsFound || []).join('; '),
    Skills_Missing: (c.skillsMissing || []).join('; '),
    AI_Summary: c.summary,
    Recommendation: c.recommendation,
    Interview_Q1: q[0] || '',
    Interview_Q2: q[1] || '',
    Interview_Q3: q[2] || '',
    Status: c.status,
    Applied_Date: c.appliedDate,
    Decision_Date: c.decisionDate || '',
    Email_Sent: c.emailSent ? 'Yes' : 'No',
    HF_Job_Family: c.jobFamily || '',
    Raw_CV_Text: (c.rawText || '').slice(0, 1000),
  }
}

function jobToRow(j) {
  return {
    Job_ID: j.id,
    Title: j.title,
    Department: j.department,
    Required_Skills: (j.requiredSkills || []).join('; '),
    Min_Experience: j.minExperience,
    Description: j.description,
    JD_Embedded: j.jdEmbedded ? 'Yes' : 'No',
    Status: j.status,
    Created_Date: j.createdDate,
    CV_Count: j.cvCount ?? 0,
  }
}

function emailLogToRow(e) {
  return {
    Log_ID: e.id,
    Candidate_ID: e.candidateId,
    Name: e.name,
    Email: e.email,
    Email_Type: e.type,
    Subject: e.subject,
    Sent_At: e.sentAt,
    Status: e.status,
    Error_Message: e.error || '',
  }
}

function pipelineLogToRow(p) {
  return {
    Log_ID: p.id,
    Candidate_ID: p.candidateId,
    Node_Name: p.node,
    Status: p.status,
    Duration_ms: p.duration,
    Error: p.error || '',
    Timestamp: p.timestamp,
  }
}

/** Build an XLSX workbook from app state and trigger a browser download. */
export function exportToExcel({ candidates, jobs, emailLogs, pipelineLogs }, filename = 'hr_database.xlsx') {
  const wb = XLSX.utils.book_new()

  const candSheet = XLSX.utils.json_to_sheet(
    candidates.length ? candidates.map(candidateToRow) : [Object.fromEntries(CANDIDATE_COLUMNS.map((c) => [c, '']))]
  )
  XLSX.utils.book_append_sheet(wb, candSheet, 'Candidates')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(jobs.map(jobToRow)), 'Jobs')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(emailLogs.map(emailLogToRow)), 'Email_Log')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pipelineLogs.map(pipelineLogToRow)), 'Pipeline_Logs')

  XLSX.writeFile(wb, filename)
}

/** Export a single arbitrary array of objects to xlsx (used by table export). */
export function exportRows(rows, sheetName, filename) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), sheetName)
  XLSX.writeFile(wb, filename)
}

function splitList(v) {
  if (!v) return []
  return String(v)
    .split(/[;|]/)
    .map((x) => x.trim())
    .filter(Boolean)
}

/** Parse an uploaded .xlsx file back into app-state shapes. Validates columns. */
export async function importFromExcel(file) {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })

  const missing = REQUIRED_SHEETS.filter((s) => !wb.SheetNames.includes(s))
  if (missing.length) {
    throw new Error(`Missing required sheet(s): ${missing.join(', ')}. Expected: ${REQUIRED_SHEETS.join(', ')}.`)
  }

  const candRows = XLSX.utils.sheet_to_json(wb.Sheets['Candidates'])
  const jobRows = XLSX.utils.sheet_to_json(wb.Sheets['Jobs'])
  const emailRows = XLSX.utils.sheet_to_json(wb.Sheets['Email_Log'])
  const pipeRows = XLSX.utils.sheet_to_json(wb.Sheets['Pipeline_Logs'])

  // validate at least the key candidate columns exist (when there are rows)
  if (candRows.length) {
    const have = Object.keys(candRows[0])
    const need = ['ID', 'Name', 'Email', 'Match_Score', 'Status']
    const miss = need.filter((c) => !have.includes(c))
    if (miss.length) throw new Error(`Candidates sheet missing columns: ${miss.join(', ')}`)
  }

  const candidates = candRows
    .filter((r) => r.ID || r.Name)
    .map((r) => ({
      id: String(r.ID),
      name: r.Name || '',
      email: r.Email || '',
      phone: r.Phone || '',
      appliedRole: r.Applied_Role || '',
      jobId: r.Job_ID != null ? String(r.Job_ID) : '',
      matchScore: Number(r.Match_Score) || 0,
      scores: {
        skills_match: Number(r.Skills_Match) || 0,
        experience_relevance: Number(r.Experience_Score) || 0,
        education_fit: Number(r.Education_Score) || 0,
        cultural_indicators: Number(r.Culture_Score) || 0,
        communication_quality: Number(r.Communication_Score) || 0,
        leadership_signals: Number(r.Leadership_Score) || 0,
      },
      skillsFound: splitList(r.Skills_Found),
      skillsMissing: splitList(r.Skills_Missing),
      summary: r.AI_Summary || '',
      recommendation: r.Recommendation || '',
      interviewQuestions: [r.Interview_Q1, r.Interview_Q2, r.Interview_Q3].filter(Boolean),
      status: r.Status || 'Pending',
      appliedDate: r.Applied_Date || '',
      decisionDate: r.Decision_Date || '',
      emailSent: String(r.Email_Sent).toLowerCase() === 'yes',
      jobFamily: r.HF_Job_Family || '',
      rawText: r.Raw_CV_Text || '',
      strengths: [],
      weaknesses: [],
      reasoning: {},
    }))

  const jobs = jobRows
    .filter((r) => r.Job_ID || r.Title)
    .map((r) => ({
      id: String(r.Job_ID),
      title: r.Title || '',
      department: r.Department || '',
      requiredSkills: splitList(r.Required_Skills),
      minExperience: Number(r.Min_Experience) || 0,
      description: r.Description || '',
      jdEmbedded: String(r.JD_Embedded).toLowerCase() === 'yes',
      status: r.Status || 'Active',
      createdDate: r.Created_Date || '',
      cvCount: Number(r.CV_Count) || 0,
    }))

  const emailLogs = emailRows.map((r) => ({
    id: String(r.Log_ID),
    candidateId: String(r.Candidate_ID),
    name: r.Name,
    email: r.Email,
    type: r.Email_Type,
    subject: r.Subject,
    sentAt: r.Sent_At,
    status: r.Status,
    error: r.Error_Message || '',
  }))

  const pipelineLogs = pipeRows.map((r) => ({
    id: String(r.Log_ID),
    candidateId: String(r.Candidate_ID),
    node: r.Node_Name,
    status: r.Status,
    duration: Number(r.Duration_ms) || 0,
    error: r.Error || '',
    timestamp: r.Timestamp,
  }))

  return { candidates, jobs, emailLogs, pipelineLogs }
}
