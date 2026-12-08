import { createApiClient } from './client'

function fakeFetch() {
  return jest.fn<Promise<Response>, Parameters<typeof fetch>>(() =>
    Promise.resolve(
      new Response(JSON.stringify({ status: 'ok', uptimeSeconds: 3 }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  )
}

function sentRequest(fetchMock: ReturnType<typeof fakeFetch>): Request {
  const req = fetchMock.mock.calls[0]?.[0]
  if (!(req instanceof Request)) throw new Error('expected a Request')
  return req
}

const baseUrl = 'https://condor-api.example.test'

describe('createApiClient', () => {
  it('calls paths under baseUrl and attaches the Firebase ID token', async () => {
    const fetchMock = fakeFetch()
    const api = createApiClient(() => Promise.resolve('id-token-123'), {
      baseUrl,
      fetch: fetchMock,
    })

    const { data } = await api.GET('/healthz')

    expect(data).toEqual({ status: 'ok', uptimeSeconds: 3 })
    const req = sentRequest(fetchMock)
    expect(req.url).toBe(`${baseUrl}/healthz`)
    expect(req.headers.get('Authorization')).toBe('Bearer id-token-123')
  })

  it('sends no Authorization header when signed out', async () => {
    const fetchMock = fakeFetch()
    const api = createApiClient(() => Promise.resolve(null), { baseUrl, fetch: fetchMock })

    await api.GET('/healthz')

    expect(sentRequest(fetchMock).headers.has('Authorization')).toBe(false)
  })
})
