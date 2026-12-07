import React, { useState } from 'react'
import { Plus, Sparkles, Trash2, Pencil, CheckCircle2, Loader2, Briefcase, X } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { Badge, Modal, EmptyState } from '../components/ui.jsx'
import { llmComplete } from '../lib/llm.js'
import { JD_ENHANCE_PROMPT } from '../lib/prompts.js'

const empty = { title: '', department: '', requiredSkills: [], minExperience: 0, description: '', status: 'Active' }

export default function JobPostings() {
  const { jobs, addJob, updateJob, deleteJob, embedJob, settings, toast } = useApp()
  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(empty)
  const [skillInput, setSkillInput] = useState('')
  const [enhancing, setEnhancing] = useState(false)
  const [embedding, setEmbedding] = useState(null)

  const openNew = () => {
    setForm(empty)
    setEditId(null)
    setSkillInput('')
    setModalOpen(true)
  }
  const openEdit = (job) => {
    setForm({ ...job })
    setEditId(job.id)
    setSkillInput('')
    setModalOpen(true)
  }

  const addSkill = () => {
    const s = skillInput.trim()
    if (s && !form.requiredSkills.includes(s)) setForm((f) => ({ ...f, requiredSkills: [...f.requiredSkills, s] }))
    setSkillInput('')
  }

  const save = async () => {
    if (!form.title.trim()) return toast('Job title is required', 'error')
    let id = editId
    if (editId) updateJob(editId, { ...form, jdEmbedded: false })
    else {
      const rec = addJob(form)
      id = rec.id
    }
    setModalOpen(false)
    // auto-embed JD
    try {
      setEmbedding(id)
      const src = await embedJob(id)
      toast(`JD embedded via ${src === 'huggingface' ? 'HuggingFace' : 'TF-IDF fallback'}`, 'success')
    } catch (e) {
      toast(`JD embed failed: ${e.message}`, 'error')
    } finally {
      setEmbedding(null)
    }
  }

  const enhance = async () => {
    if (!settings.groqApiKey) return toast('Configure GROQ_API_KEY in .env.local first', 'error')
    if (!form.description.trim()) return toast('Add a description to enhance', 'error')
    setEnhancing(true)
    try {
      const improved = await llmComplete({
        apiKey: settings.groqApiKey,
        model: settings.groqModel,
        prompt: JD_ENHANCE_PROMPT.format({
          job_title: form.title,
          department: form.department,
          description: form.description,
        }),
        temperature: 0.5,
        maxTokens: settings.maxTokens,
      })
      setForm((f) => ({ ...f, description: improved.trim() }))
      toast('JD enhanced with AI', 'success')
    } catch (e) {
      toast(`Enhance failed: ${e.message}`, 'error')
    } finally {
      setEnhancing(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{jobs.length} job postings</p>
        <button onClick={openNew} className="btn-primary">
          <Plus size={16} /> New Job
        </button>
      </div>

      {jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No job postings yet"
          description="Create your first role so candidates can be matched against it."
          action={
            <button onClick={openNew} className="btn-primary">
              <Plus size={16} /> Create Job
            </button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {jobs.map((job) => (
            <div key={job.id} className="card p-5 flex flex-col gap-3 hover:border-primary/40 transition-colors">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-txt">{job.title}</h3>
                  <p className="text-xs text-muted">{job.department} · {job.minExperience}+ yrs</p>
                </div>
                <Badge color={job.status === 'Active' ? 'success' : 'neutral'}>{job.status}</Badge>
              </div>
              <p className="text-sm text-muted line-clamp-3">{job.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {(job.requiredSkills || []).slice(0, 6).map((s) => (
                  <span key={s} className="chip bg-maroon-600/8 text-maroon-700 border border-maroon-600/20">{s}</span>
                ))}
              </div>
              <div className="flex items-center justify-between mt-auto pt-2 border-t border-border">
                <div className="flex items-center gap-2">
                  {embedding === job.id ? (
                    <Badge color="primary"><Loader2 size={12} className="animate-spin" /> Embedding…</Badge>
                  ) : job.jdEmbedded ? (
                    <Badge color="success"><CheckCircle2 size={12} /> JD Embedded</Badge>
                  ) : (
                    <Badge color="warning">Not embedded</Badge>
                  )}
                  <span className="text-xs text-muted">{job.cvCount || 0} CVs</span>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(job)} className="btn-ghost p-2"><Pencil size={14} /></button>
                  <button onClick={() => deleteJob(job.id)} className="btn-ghost p-2 hover:text-danger"><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? 'Edit Job Posting' : 'New Job Posting'}
        wide
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="btn-ghost">Cancel</button>
            <button onClick={save} className="btn-primary">Save & Embed JD</button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Job Title *</label>
              <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Senior Software Engineer" />
            </div>
            <div>
              <label className="label">Department</label>
              <input className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Engineering" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Min Experience (years)</label>
              <input type="number" min="0" className="input" value={form.minExperience} onChange={(e) => setForm({ ...form, minExperience: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option>Active</option>
                <option>Closed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Required Skills</label>
            <div className="flex gap-2">
              <input
                className="input"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="Type a skill, press Enter"
              />
              <button onClick={addSkill} className="btn-outline shrink-0">Add</button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {form.requiredSkills.map((s) => (
                <span key={s} className="chip bg-maroon-600/8 text-maroon-700 border border-maroon-600/20">
                  {s}
                  <button onClick={() => setForm((f) => ({ ...f, requiredSkills: f.requiredSkills.filter((x) => x !== s) }))}>
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label mb-0">Job Description</label>
              <button onClick={enhance} disabled={enhancing} className="btn-ghost text-xs text-primary">
                {enhancing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} Enhance JD with AI
              </button>
            </div>
            <textarea
              className="input min-h-[140px] resize-y"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the role, responsibilities, and requirements…"
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
