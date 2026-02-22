import { createError, getRouterParam, readBody } from 'h3'
import { toggleMarkSchema } from '../../../../shared/schemas'
import { toggleMark } from '../../../services/rooms'
import { getReconnectToken } from '../../../utils/http'
import { broadcast } from '../../../utils/realtime'

export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase()
  if (!code) {
    throw createError({ statusCode: 400, statusMessage: 'Room code is required' })
  }

  const payload = toggleMarkSchema.safeParse(await readBody(event))
  if (!payload.success) {
    throw createError({ statusCode: 400, statusMessage: payload.error.issues[0]?.message || 'Invalid request' })
  }

  const reconnectToken = getReconnectToken(event) || payload.data.reconnectToken
  if (!reconnectToken) {
    throw createError({ statusCode: 400, statusMessage: 'Player token is required' })
  }

  const result = toggleMark(code, reconnectToken, payload.data.cellIndex)

  broadcast(code, {
    type: 'mark_toggled',
    payload: result.changed
  })

  broadcast(code, {
    type: 'score_updated',
    payload: { players: result.state.players }
  })

  if (result.winnerRecorded) {
    broadcast(code, {
      type: 'winner_recorded',
      payload: result.winnerRecorded
    })
  }

  if (result.roomFinished) {
    broadcast(code, {
      type: 'room_finished',
      payload: result.roomFinished
    })
  }

  broadcast(code, {
    type: 'room_state',
    payload: result.state
  })

  return result.state
})
