# TalentLens — AI HR CV Screening Portal

A React app that screens candidate CVs with a 7-step pipeline: extract →
entity-extract → embed → RAG retrieve → score → recommend → draft emails. It
uses **Groq** through a local Vite-server proxy, optional **HuggingFace**
embeddings, browser `localStorage` for workspace data, Excel import/export, and
**EmailJS**.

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

The local proxy is only available with `npm run dev`. For deployment, configure
a server-side proxy and provider secrets; do not put provider keys in browser code.

## Optional services

- **HuggingFace:** Set `HF_TOKEN` in `.env.local` for hosted embeddings and
  classification. Without it, embeddings use TF-IDF and classification uses a
  local heuristic.
- **EmailJS:** Configure its service, template IDs, and public key in
  `src/config.js` to send candidate emails.
- **Supabase:** Not required in local mode. Workspace data is stored in this
  browser only; CV files are not uploaded or shared between devices.

## Architecture

```
src/
  lib/
    langchain.js   PromptTemplate, Json/StringOutputParser, RunnableSequence,
                   RecursiveCharacterTextSplitter, ConversationBufferMemory
    llm.js         Groq chat-completions client routed through the local AI proxy
    embeddings.js  HF embeddings, cosine similarity, InMemoryVectorStore,
                   TF-IDF fallback, zero-shot job-family classification
    documents.js   PDF.js + mammoth.js loaders + chunking (500 tok / 50 overlap)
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
