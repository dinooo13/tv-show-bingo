import { createError, getRouterParam, readBody } from 'h3'
import { joinRoomSchema } from '../../../../shared/schemas'
import { buildRoomState } from '../../../services/room-state'
import { joinRoom } from '../../../services/rooms'
import { broadcast } from '../../../utils/realtime'

export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase()
  if (!code) {
    throw createError({ statusCode: 400, statusMessage: 'Room code missing' })
  }

  const payload = joinRoomSchema.safeParse(await readBody(event))
  if (!payload.success) {
    throw createError({ statusCode: 400, statusMessage: payload.error.issues[0]?.message || 'Invalid request' })
  }

  const joined = joinRoom(code, payload.data)
  const state = buildRoomState(joined.roomCode, joined.reconnectToken)

  broadcast(joined.roomCode, {
    type: 'player_joined',
    payload: {
      playerId: joined.playerId,
      nickname: state.players.find((player) => player.playerId === joined.playerId)?.nickname || payload.data.nickname
    }
  })

  broadcast(joined.roomCode, {
    type: 'room_state',
    payload: state
  })

  return {
    ...joined,
    state
  }
})
