import type { H3Event } from 'h3'
import { getCookie, getHeader, getQuery } from 'h3'

export function getReconnectToken(event: H3Event): string | null {
  const headerToken = getHeader(event, 'x-player-token')
  if (headerToken) {
    return headerToken
  }

  const cookieToken = getCookie(event, 'playerToken')
  if (cookieToken) {
    return cookieToken
  }

  const query = getQuery(event)
  if (typeof query.token === 'string' && query.token.length > 0) {
    return query.token
  }

  return null
}
