import { createError, getRouterParam } from 'h3'
import { buildRoomState } from '../../../services/room-state'
import { getReconnectToken } from '../../../utils/http'

export default defineEventHandler((event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase()

  if (!code) {
    throw createError({ statusCode: 400, statusMessage: 'Room code is required' })
  }

  const token = getReconnectToken(event)
  return buildRoomState(code, token)
})
