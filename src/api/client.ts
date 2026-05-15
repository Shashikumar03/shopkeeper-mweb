function normalizeBaseUrl(raw: string): string {
  const t = raw.trim()
  if (!t) return ''
  return t.endsWith('/') ? t.slice(0, -1) : t
}

/** Empty string = same-origin (use Vite `/api` proxy in dev, or deploy behind same host). */
export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE
  return normalizeBaseUrl(typeof raw === 'string' ? raw : '')
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const base = getApiBaseUrl()
  const p = path.startsWith('/') ? path : `/${path}`
  const url = base ? `${base}${p}` : p
  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(init.json !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...init.headers,
  }
  const { json, ...rest } = init
  const body =
    json !== undefined ? JSON.stringify(json) : (rest as RequestInit).body
  const res = await fetch(url, { ...rest, headers, body })
  const text = await res.text()
  let data: unknown
  if (text) {
    try {
      data = JSON.parse(text) as unknown
    } catch {
      data = text
    }
  }
  if (!res.ok) {
    const msg =
      typeof data === 'object' && data !== null && 'message' in data
        ? String((data as { message: unknown }).message)
        : text || res.statusText
    throw new Error(`HTTP ${res.status}: ${msg}`)
  }
  return data as T
}
