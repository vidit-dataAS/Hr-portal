// Routes provider calls through the local Vite server so API keys stay out of
// the browser bundle.
export async function proxyFetch(provider, path, body, signal) {
  return fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider, path, body }),
    signal,
  })
}
