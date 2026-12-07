// Loads src/config.js (private, git-ignored) when it exists, otherwise falls
// back to the committed src/config.example.js defaults.
const local = import.meta.glob('./config.js', { eager: true })
const example = import.meta.glob('./config.example.js', { eager: true })

export const APP_CONFIG = (local['./config.js'] ?? example['./config.example.js']).APP_CONFIG
