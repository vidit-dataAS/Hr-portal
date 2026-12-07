// ---------------------------------------------------------------------------
// APP CONFIGURATION — example / defaults
// Copy this file to src/config.js (git-ignored) and fill in your own EmailJS
// IDs and company branding. If src/config.js is missing, the app uses these
// defaults (see src/appConfig.js), so a fresh clone still builds and runs.
// Secret API keys (Groq, HuggingFace) never go here — they live in
// .env.local and are used server-side by the AI proxy.
// ---------------------------------------------------------------------------

export const APP_CONFIG = {
  // ---- Groq (LLM) — key is server-side in .env.local --------------------
  groq: {
    apiKey: '',
    model: 'openai/gpt-oss-20b',
    useProxy: true,
    minIntervalMs: 2000,
  },

  // ---- HuggingFace (optional) — token is server-side in .env.local ------
  huggingface: {
    token: '',
    model: 'sentence-transformers/all-MiniLM-L6-v2',
    useProxy: true,
  },

  // ---- EmailJS (acceptance / rejection emails) --------------------------
  emailjs: {
    serviceId: '',          // service_xxxxxxx
    acceptTemplateId: '',   // template_xxxxxxx
    rejectTemplateId: '',   // template_xxxxxxx
    publicKey: '',          // Account → General → API Keys
    fromName: 'TalentHR',
    fromEmail: '',
  },

  // ---- Company branding -------------------------------------------------
  company: {
    name: 'TalentHR',
    logoUrl: '',
    hrManager: '',
    contactEmail: '',
  },
}
