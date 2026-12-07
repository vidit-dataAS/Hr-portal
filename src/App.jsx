import React, { useState } from 'react'
import { Loader2 } from 'lucide-react'
import Layout from './components/Layout.jsx'
import { ToastContainer } from './components/ui.jsx'
import { useApp } from './context/AppContext.jsx'
import Dashboard from './pages/Dashboard.jsx'
import JobPostings from './pages/JobPostings.jsx'
import CVInbox from './pages/CVInbox.jsx'
import Candidates from './pages/Candidates.jsx'
import Settings from './pages/Settings.jsx'

export default function App() {
  const [page, setPage] = useState('dashboard')
  const { toasts, dismissToast, dataLoading, jobs, candidates } = useApp()

  // First load of the workspace — avoid flashing an empty dashboard.
  if (dataLoading && !jobs.length && !candidates.length) {
    return (
      <div className="min-h-screen grid place-items-center bg-bg">
        <div className="flex flex-col items-center gap-3 text-muted">
          <Loader2 className="animate-spin text-primary" size={26} />
          <p className="text-sm">Loading your workspace…</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <Layout page={page} setPage={setPage}>
        {page === 'dashboard' && <Dashboard goTo={setPage} />}
        {page === 'jobs' && <JobPostings />}
        {page === 'inbox' && <CVInbox goTo={setPage} />}
        {page === 'candidates' && <Candidates />}
        {page === 'settings' && <Settings />}
      </Layout>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}
