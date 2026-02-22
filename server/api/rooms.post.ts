import { createError, readBody } from 'h3'
import { createRoomSchema } from '../../shared/schemas'
import { buildRoomState } from '../services/room-state'
import { createRoom } from '../services/rooms'

export default defineEventHandler(async (event) => {
  const payload = createRoomSchema.safeParse(await readBody(event))

  if (!payload.success) {
    throw createError({ statusCode: 400, statusMessage: payload.error.issues[0]?.message || 'Invalid request' })
  }

  const created = createRoom(payload.data)
  const state = buildRoomState(created.roomCode, created.reconnectToken)

  return {
    ...created,
    state
  }
})
