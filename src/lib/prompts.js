import { PromptTemplate } from './langchain.js'

// All agent prompts as reusable LangChain-style templates.

export const ENTITY_EXTRACTION_PROMPT = PromptTemplate.fromTemplate(
  `You are an expert HR data extractor. Extract structured information from the following CV text.
Return ONLY valid JSON, no markdown, no commentary.

CV Text:
"""
{cv_text}
"""

Return JSON with EXACTLY this shape (use null / empty arrays when unknown):
{
  "name": string,
  "email": string,
  "phone": string,
  "education": [{ "degree": string, "institution": string, "year": string }],
  "total_experience_years": number,
  "companies": [{ "name": string, "role": string, "duration": string }],
  "roles": [string],
  "skills": [string],
  "certifications": [string],
  "languages": [string]
}`
)

export const SCORING_PROMPT = PromptTemplate.fromTemplate(
  `You are a senior recruiter scoring ONE candidate against ONE specific role.
Score STRICTLY on evidence found in the CV text. Do NOT assume, infer, or invent
any experience, skill, employer, product, or achievement that is not explicitly
written. Return ONLY valid JSON, no markdown.

Job Title: {job_title}
Job Description:
"""
{job_description}
"""
Required Skills: {required_skills}
Minimum Experience (years): {min_experience}

Candidate Profile (JSON, may be incomplete): {candidate_profile}

FULL CV TEXT (this is the primary source of truth — rely on it over the profile):
"""
{cv_text}
"""

Most Relevant CV Sections (semantic search, for emphasis only):
"""
{retrieved_context}
"""

SCORING RULES — follow exactly:
- Every score and justification must be backed by text that actually appears in the CV. If a fact is not stated, treat it as ABSENT (do not give benefit of the doubt).
- skills_match: high ONLY if the CV shows the SPECIFIC skills/products/domain the JD names (e.g. the exact products or tools). Generic or merely adjacent skills score in the middle or lower.
- experience_relevance: judge against the JD's CORE function. If the candidate lacks the core experience the role demands (e.g. the specific product sales or domain in the JD), score 0-4 even if they are experienced in something else. If total relevant experience is clearly below {min_experience} years, cap this dimension at 5.
- education_fit: score against the education the JD asks for.
- Never reward unrelated strengths as if they matched this role.
- skills_found: ONLY skills that literally appear in the CV AND are relevant to this job. skills_missing: required skills named in the JD that are NOT in the CV.
- If the CV text is empty, garbled, or unreadable, set ALL scores to 0 and say "CV text could not be read" in each justification.

Score 0-10 on EACH dimension with a one-sentence, evidence-based justification.
Return JSON with EXACTLY this shape:
{
  "scores": {
    "skills_match": number,
    "experience_relevance": number,
    "education_fit": number,
    "cultural_indicators": number,
    "communication_quality": number,
    "leadership_signals": number
  },
  "reasoning": {
    "skills_match": string,
    "experience_relevance": string,
    "education_fit": string,
    "cultural_indicators": string,
    "communication_quality": string,
    "leadership_signals": string
  },
  "skills_found": [string],
  "skills_missing": [string]
}`
)

export const RECOMMENDATION_PROMPT = PromptTemplate.fromTemplate(
  `You are a hiring manager making the final call. Be conservative and evidence-based.
Do NOT invent achievements, numbers, or experience the candidate does not have.
Return ONLY valid JSON, no markdown.

Job Title: {job_title}
Job Requirements:
"""
{job_description}
"""
Candidate Profile (JSON): {candidate_profile}
Dimension Scores (JSON): {scores}
Weighted Total Score (advisory only): {total}/100

DECISION RULES — follow exactly:
- The role's MUST-HAVE requirements outweigh the numeric total. If the candidate clearly
  lacks a core requirement of this JD (the specific experience / product / domain it demands),
  do NOT say "Strong Hire" — choose "Consider" at best, or "Reject" if the gap is fundamental.
- "Strong Hire": meets the core requirement AND most criteria (typically total > 80).
- "Consider": transferable / adjacent fit, or a partial match worth interviewing (typically 50-80).
- "Reject": missing the core requirement, or clearly below bar (typically < 50).
- summary: exactly 3 factual sentences grounded ONLY in the candidate's real CV. Name their actual
  strongest relevant point and their biggest gap for THIS role. Never fabricate.
- strengths/weaknesses: concrete and specific to this candidate and this role.
Return JSON with EXACTLY this shape:
{
  "recommendation": "Strong Hire" | "Consider" | "Reject",
  "confidence": number,           // 0-100
  "summary": string,              // exactly 3 sentences, recruiter-friendly
  "strengths": [string, string, string],
  "weaknesses": [string, string, string],
  "interview_questions": [string, string, string]   // specific to this candidate
}`
)

export const EMAIL_DRAFT_PROMPT = PromptTemplate.fromTemplate(
  `Draft professional, warm, personalized HR emails for this candidate.
Return ONLY valid JSON, no markdown.

Company: {company_name}
Job Title: {job_title}
Candidate Name: {candidate_name}
Candidate's Top Strength: {top_strength}
HR Manager Name: {hr_manager}

Write BOTH an acceptance email (advancing them to interview) and a rejection email
(empathetic, mentioning one genuine positive). Sign off with the HR manager and company.
Return JSON with EXACTLY this shape:
{
  "acceptance_email": { "subject": string, "body": string },
  "rejection_email": { "subject": string, "body": string }
}`
)

export const JD_ENHANCE_PROMPT = PromptTemplate.fromTemplate(
  `You are an expert recruitment copywriter. Improve the following job description:
better structure, clearer responsibilities, explicit requirements, and an inclusive tone.
Keep it realistic for the role. Return ONLY the improved job description as plain text.

Job Title: {job_title}
Department: {department}
Current Description:
"""
{description}
"""`
)

export const HR_CHAT_PROMPT = PromptTemplate.fromTemplate(
  `You are an HR assistant answering questions about a specific candidate.
Use ONLY the information provided. Be concise and factual.

Candidate Profile (JSON): {candidate_profile}
Analysis Summary: {summary}
Scores (JSON): {scores}

Conversation so far:
{history}

HR question: {question}
Answer:`
)
