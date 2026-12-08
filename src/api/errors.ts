import type { components } from './schema'

type ErrorBody = components['schemas']['Error']

/** A condor-api error response (`{ error: { code, message, details } }`). */
export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly details: unknown

  constructor(status: number, body: unknown) {
    const err = isErrorBody(body) ? body.error : undefined
    super(err?.message ?? `Request failed (${status})`)
    this.name = 'ApiError'
    this.status = status
    this.code = err?.code ?? 'unknown'
    this.details = err?.details
  }
}

function isErrorBody(body: unknown): body is ErrorBody {
  return (
    typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof (body as ErrorBody).error?.code === 'string'
  )
}
