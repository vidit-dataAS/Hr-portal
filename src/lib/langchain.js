// ---------------------------------------------------------------------------
// Lightweight, browser-safe re-implementations of the LangChain primitives we
// rely on. Mirrors the @langchain/core API surface (PromptTemplate,
// output parsers, RunnableSequence, RecursiveCharacterTextSplitter,
// ConversationBufferMemory) without pulling the full node-oriented package.
// ---------------------------------------------------------------------------

/** PromptTemplate.fromTemplate("Hello {name}").format({ name: "x" }) */
export class PromptTemplate {
  constructor(template) {
    this.template = template
  }
  static fromTemplate(template) {
    return new PromptTemplate(template)
  }
  format(vars = {}) {
    return this.template.replace(/\{(\w+)\}/g, (_, key) =>
      key in vars ? String(vars[key]) : `{${key}}`
    )
  }
}

/** Passes the model output straight through as a string. */
export class StringOutputParser {
  async parse(text) {
    return String(text ?? '')
  }
}

/**
 * Pulls the first valid JSON object/array out of an LLM response, tolerating
 * ```json fences, leading prose, and trailing commentary.
 */
export class JsonOutputParser {
  async parse(text) {
    return JsonOutputParser.extract(text)
  }
  static extract(text) {
    if (text == null) throw new Error('Empty LLM response')
    if (typeof text === 'object') return text
    let s = String(text).trim()

    // strip markdown fences
    const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
    if (fence) s = fence[1].trim()

    // direct parse first
    try {
      return JSON.parse(s)
    } catch {
      /* fall through to bracket scanning */
    }

    // find the outermost { } or [ ]
    const start = s.search(/[[{]/)
    if (start === -1) throw new Error('No JSON found in response')
    const open = s[start]
    const close = open === '{' ? '}' : ']'
    let depth = 0
    let inStr = false
    let esc = false
    for (let i = start; i < s.length; i++) {
      const c = s[i]
      if (inStr) {
        if (esc) esc = false
        else if (c === '\\') esc = true
        else if (c === '"') inStr = false
        continue
      }
      if (c === '"') inStr = true
      else if (c === open) depth++
      else if (c === close) {
        depth--
        if (depth === 0) {
          const candidate = s.slice(start, i + 1)
          try {
            return JSON.parse(candidate)
          } catch (e) {
            // last resort: relax trailing commas
            try {
              return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1'))
            } catch {
              throw new Error('Malformed JSON in LLM response')
            }
          }
        }
      }
    }
    throw new Error('Unterminated JSON in LLM response')
  }
}

/**
 * RunnableSequence.from([a, b, c]) — invoke runs each step in order, feeding
 * each output into the next. Steps may be plain async functions or objects
 * exposing an `invoke`/`format`/`parse` method.
 */
export class RunnableSequence {
  constructor(steps) {
    this.steps = steps
  }
  static from(steps) {
    return new RunnableSequence(steps)
  }
  async invoke(input) {
    let value = input
    for (const step of this.steps) {
      if (typeof step === 'function') value = await step(value)
      else if (step.invoke) value = await step.invoke(value)
      else if (step.format) value = step.format(value)
      else if (step.parse) value = await step.parse(value)
    }
    return value
  }
}

/**
 * RecursiveCharacterTextSplitter — splits text by a hierarchy of separators,
 * targeting ~chunkSize characters with chunkOverlap carryover. We approximate
 * "500 tokens / 50 overlap" with a ~4 chars/token heuristic.
 */
export class RecursiveCharacterTextSplitter {
  constructor({ chunkSize = 2000, chunkOverlap = 200, separators } = {}) {
    this.chunkSize = chunkSize
    this.chunkOverlap = chunkOverlap
    this.separators = separators || ['\n\n', '\n', '. ', ' ', '']
  }

  static fromTokens({ tokens = 500, overlapTokens = 50, charsPerToken = 4 } = {}) {
    return new RecursiveCharacterTextSplitter({
      chunkSize: tokens * charsPerToken,
      chunkOverlap: overlapTokens * charsPerToken,
    })
  }

  splitText(text) {
    const clean = (text || '').replace(/\r\n/g, '\n').trim()
    if (!clean) return []
    if (clean.length <= this.chunkSize) return [clean]

    const pieces = this._split(clean, this.separators)

    // merge small pieces up to chunkSize with overlap
    const chunks = []
    let current = ''
    for (const piece of pieces) {
      if ((current + piece).length <= this.chunkSize) {
        current += piece
      } else {
        if (current.trim()) chunks.push(current.trim())
        // carry overlap from the tail of the previous chunk
        const overlap = current.slice(-this.chunkOverlap)
        current = overlap + piece
        // a single piece bigger than chunkSize: hard-slice it
        while (current.length > this.chunkSize) {
          chunks.push(current.slice(0, this.chunkSize).trim())
          current = current.slice(this.chunkSize - this.chunkOverlap)
        }
      }
    }
    if (current.trim()) chunks.push(current.trim())
    return chunks.filter(Boolean)
  }

  _split(text, separators) {
    const [sep, ...rest] = separators
    if (sep === '' || sep === undefined) return text.split('')
    const parts = text.split(sep).map((p, i, arr) => (i < arr.length - 1 ? p + sep : p))
    return parts.filter((p) => p.length)
  }
}

/** ConversationBufferMemory — tracks multi-turn HR Q&A about a candidate. */
export class ConversationBufferMemory {
  constructor() {
    this.messages = []
  }
  addUserMessage(content) {
    this.messages.push({ role: 'user', content })
  }
  addAIMessage(content) {
    this.messages.push({ role: 'assistant', content })
  }
  getMessages() {
    return this.messages
  }
  getBufferString() {
    return this.messages.map((m) => `${m.role === 'user' ? 'HR' : 'AI'}: ${m.content}`).join('\n')
  }
  clear() {
    this.messages = []
  }
}
