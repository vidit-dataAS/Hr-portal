import React from 'react'
import { SlidersHorizontal, RotateCcw, ShieldCheck } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { GROQ_MODELS } from '../lib/llm.js'

const WEIGHT_KEYS = [
  { key: 'skills_match', label: 'Skills Match' },
  { key: 'experience_relevance', label: 'Experience' },
  { key: 'education_fit', label: 'Education' },
  { key: 'cultural_indicators', label: 'Culture' },
  { key: 'communication_quality', label: 'Communication' },
  { key: 'leadership_signals', label: 'Leadership' },
]

// Balanced default that sums to 100% and weights experience meaningfully.
const RECOMMENDED_WEIGHTS = {
  skills_match: 30,
  experience_relevance: 25,
  education_fit: 15,
  cultural_indicators: 10,
  communication_quality: 10,
  leadership_signals: 10,
}

// Provider keys and EmailJS credentials stay server-side or in private config.
export default function Settings() {
  const { settings, updateSettings, resetDemo } = useApp()

  return (
    <div className="max-w-3xl space-y-4">
      <div className="card p-4 flex items-center gap-3 bg-success/5 border-success/30">
        <ShieldCheck size={20} className="text-success shrink-0" />
        <p className="text-sm text-maroon-700">
          Groq powers AI analysis. Set <code>GROQ_API_KEY</code> in <code>.env.local</code> and restart the dev server;
          keep the key out of browser code.
        </p>
      </div>

      <div className="card p-5 space-y-3">
        <h3 className="font-semibold text-txt">AI model</h3>
        <div>
          <label className="label" htmlFor="groq-model">Groq model</label>
          <select
            id="groq-model"
            className="input max-w-md"
            value={settings.groqModel}
            onChange={(event) => update({ groqModel: event.target.value })}
          >
            {GROQ_MODELS.map((model) => (
              <option key={model.id} value={model.id}>{model.label}</option>
            ))}
          </select>
        </div>
      </div>

      <ScoringSettings settings={settings} update={updateSettings} />

      <div className="pt-4 border-t border-border flex justify-end">
        <button onClick={resetDemo} className="btn-ghost text-xs">
          <RotateCcw size={14} /> Reset demo data
        </button>
      </div>
    </div>
  )
}

function ScoringSettings({ settings, update }) {
  const w = settings.scoringWeights
  const total = Object.values(w).reduce((a, b) => a + b, 0)
  const setWeight = (key, val) => update({ scoringWeights: { ...w, [key]: val } })
  return (
    <div className="card p-5 space-y-4">
      <h3 className="font-semibold text-txt flex items-center gap-2">
        <SlidersHorizontal size={18} className="text-primary" /> Scoring Configuration
      </h3>
      <div className="grid sm:grid-cols-2 gap-4">
        <Slider
          label={`Auto-reject threshold: ${settings.thresholds.autoReject}%`}
          min={0}
          max={60}
          value={settings.thresholds.autoReject}
          onChange={(v) => update({ thresholds: { ...settings.thresholds, autoReject: v } })}
        />
        <Slider
          label={`Auto-flag threshold: ${settings.thresholds.autoFlag}%`}
          min={60}
          max={100}
          value={settings.thresholds.autoFlag}
          onChange={(v) => update({ thresholds: { ...settings.thresholds, autoFlag: v } })}
        />
      </div>
      <div className="pt-2">
        <div className="flex items-center justify-between mb-2">
          <p className="label mb-0">Dimension Weights</p>
          <div className="flex items-center gap-3">
            <span className={`text-xs font-medium ${total === 100 ? 'text-success' : 'text-warning'}`}>
              Total: {total}%{total !== 100 && ' (should be 100%)'}
            </span>
            <button
              onClick={() => update({ scoringWeights: { ...RECOMMENDED_WEIGHTS } })}
              className="btn-outline text-[11px] py-1 px-2"
            >
              <RotateCcw size={12} /> Reset to recommended
            </button>
          </div>
        </div>
        {w.experience_relevance === 0 && (
          <p className="text-xs text-warning mb-2">
            Experience weight is 0% — relevant experience is being ignored. For roles that require
            experience, set it above 0 (or click “Reset to recommended”).
          </p>
        )}
        <div className="space-y-3">
          {WEIGHT_KEYS.map((d) => (
            <div key={d.key} className="flex items-center gap-3">
              <span className="text-xs text-muted w-28">{d.label}</span>
              <input
                type="range"
                min="0"
                max="50"
                value={w[d.key]}
                onChange={(e) => setWeight(d.key, Number(e.target.value))}
                className="flex-1 accent-primary"
              />
              <span className="text-xs text-txt w-10 text-right">{w[d.key]}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Slider({ label, min, max, step = 1, value, onChange }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  )
}
