import React from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

// Catches any render-time error anywhere below it and shows a friendly recovery
// card instead of a blank white screen.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    // Keep a console trail for debugging; never surfaces to the user.
    console.error('[TalentHR] Unexpected error:', error, info)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="min-h-screen grid place-items-center bg-bg p-6">
        <div className="card max-w-md w-full p-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 border border-amber-500/25">
            <AlertTriangle size={24} />
          </div>
          <h1 className="font-display text-xl font-bold text-txt">Something went wrong</h1>
          <p className="mt-2 text-sm text-muted">
            The page hit an unexpected error. Your saved data is safe — reloading usually fixes it.
          </p>
          <button onClick={() => window.location.reload()} className="btn-primary mt-6 w-full">
            <RotateCcw size={16} /> Reload TalentHR
          </button>
        </div>
      </div>
    )
  }
}
