# TalentHR — AI CV Screening Portal

TalentHR is a React + Vite web app that helps HR teams screen candidate CVs.
Upload a CV (PDF, DOCX, TXT or an image) in the **CV Inbox** and a 7-step AI
pipeline runs live: extract → entity-extract → embed → RAG retrieve → score →
recommend → draft emails. Each candidate gets a match score, a per-dimension
breakdown (skills, experience, education, culture, communication, leadership)
and a hire recommendation. You can then accept or reject them and send the
email through EmailJS.

- **AI:** Groq (default model `openai/gpt-oss-20b`), called through a server-side
  proxy so API keys never reach the browser. HuggingFace embeddings are
  optional; without them the app falls back to TF-IDF.
- **Documents:** PDF.js and mammoth.js, with tesseract.js OCR for scanned PDFs
  and images.
- **Data:** stored in your browser's `localStorage`; Excel import/export via SheetJS.
- **Pages:** Dashboard, Job Postings, CV Inbox, Candidates, Settings.

## Screenshots

**Dashboard** — CV volume, decision ratio, score trends and live pipeline status

![TalentHR dashboard](docs/screenshots/dashboard.png)

**Candidates** — search, filter, compare and act on screened candidates

![TalentHR candidates list](docs/screenshots/candidates.png)

*Screenshots show the built-in demo data.*

## Quick start

```bash
cd hr-portal
npm install
```

Copy `.env.example` to `.env.local` in PowerShell:

```powershell
Copy-Item .env.example .env.local
```

If `.env.local` already exists, edit it instead of overwriting it.

Optionally copy the app config so you can set EmailJS IDs and branding:

```powershell
Copy-Item src/config.example.js src/config.js
```

`src/config.js` is git-ignored. If it doesn't exist, the app uses the defaults
in `src/config.example.js`.

Add a Groq API key to `.env.local`:

```env
GROQ_API_KEY=your_new_groq_api_key
HF_TOKEN=
```

The default model is `openai/gpt-oss-20b`. You can choose another listed Groq
model in **Settings → AI model**; availability may depend on your Groq account.

Then start the app:

```bash
npm run dev
```

Open http://localhost:5173. On first run, the app seeds demo jobs and candidates
into this browser's local storage. Restart the dev server after changing `.env.local`.

## Deploying to Vercel

`api/ai.js` is a Vercel serverless function that serves the same `/api/ai`
proxy in production as the Vite dev server does locally. Import the repo in
Vercel and add `GROQ_API_KEY` (and optionally `HF_TOKEN`) under
**Project → Settings → Environment Variables**, then redeploy. Never put
provider keys in browser code.

## Optional services

- **HuggingFace:** Set `HF_TOKEN` in `.env.local` for hosted embeddings and
  classification. Without it, embeddings use TF-IDF and classification uses a
  local heuristic.
- **EmailJS:** Set the service ID, template IDs and public key in
  `src/config.js` (copied from `src/config.example.js`) to send candidate emails.

There is no backend database: workspace data is stored in this browser only,
and CV files are read in memory, not uploaded or shared between devices.

## Architecture

```
api/
  ai.js          Vercel serverless AI proxy (production)
src/
  appConfig.js   Loads src/config.js, or falls back to config.example.js
  config.example.js  Committed default config (EmailJS IDs, branding)
  lib/
    langchain.js   PromptTemplate, Json/StringOutputParser, RunnableSequence,
                   RecursiveCharacterTextSplitter, ConversationBufferMemory
    llm.js         Groq chat-completions client routed through the local AI proxy
    embeddings.js  HF embeddings, cosine similarity, InMemoryVectorStore,
                   TF-IDF fallback, zero-shot job-family classification
    documents.js   PDF.js + mammoth.js loaders, tesseract.js OCR fallback,
                   chunking (500 tok / 50 overlap)
    db.js          localStorage workspace (jobs, candidates, logs)
    pipeline.js    CVAnalysisPipeline — the 7-node LangGraph runner
    excel.js       SheetJS read/write (Candidates, Jobs, Email_Log, Pipeline_Logs)
    email.js       EmailJS sending
    prompts.js     All agent prompt templates
    dummyData.js   Demo seed + default settings
  context/AppContext.jsx   Global state + all actions
  components/    Layout, UI primitives, widgets, CandidateCard (3D flip), EmailModal
  pages/         Dashboard, JobPostings, CVInbox, Candidates, Settings
```

## The pipeline (LangGraph state machine)

Each node is an async function mutating a shared state object; `node_status`
and timings stream to the UI so the stepper animates live. On failure a node
retries, logs to `Pipeline_Logs`, and surfaces a retry button. HF failures
degrade gracefully to TF-IDF; the run never hard-stops on embeddings.

## Excel import and export

`Export Excel` writes a 4-sheet workbook. `Import Excel` validates the required
sheets/columns and loads them into app state. Sheets: **Candidates**,
**Jobs**, **Email_Log**, **Pipeline_Logs**.
