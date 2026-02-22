import { createError, getRouterParam } from 'h3'
import { buildRoomState } from '../../../services/room-state'
import { endRoom } from '../../../services/rooms'
import { getReconnectToken } from '../../../utils/http'
import { broadcast } from '../../../utils/realtime'

export default defineEventHandler((event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase()
  const reconnectToken = getReconnectToken(event)

  if (!code || !reconnectToken) {
    throw createError({ statusCode: 400, statusMessage: 'Room code and token are required' })
  }

  endRoom(code, reconnectToken)
  const state = buildRoomState(code, reconnectToken)

  broadcast(code, {
    type: 'room_finished',
    payload: {
      winners: state.winners,
      status: state.room.status
    }
  })

  broadcast(code, {
    type: 'room_state',
    payload: state
  })

  return { ok: true, state }
})
