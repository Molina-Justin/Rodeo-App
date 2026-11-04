import type { components } from './schema'

export type Schemas = components['schemas']

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    // FastAPI validation errors arrive as a list of { msg }
    const detail = Array.isArray(body?.detail)
      ? body.detail.map((d: { msg: string }) => d.msg).join('; ')
      : body?.detail
    // no detail on a 5xx: the dev proxy couldn't reach the backend, or it crashed
    const fallback = response.status >= 500 ? "The backend didn't respond. Make sure it's running (make dev)." : response.statusText
    throw new ApiError(response.status, detail ?? fallback)
  }
  // 204 No Content (e.g. DELETE) has no body to parse
  return response.status === 204 ? (undefined as T) : response.json()
}
