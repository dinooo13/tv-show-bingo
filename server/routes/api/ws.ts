import { and, eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import type { SocketEvent } from '../../../shared/types'
import { wsSubscribeSchema } from '../../../shared/schemas'
import { db } from '../../db/client'
import { players, rooms } from '../../db/schema'
import { buildRoomState } from '../../services/room-state'
import { hashToken } from '../../utils/tokens'
import { broadcast, registerPeer, unregisterPeer } from '../../utils/realtime'

type RoomPeer = {
  id: string
  roomCode?: string
  playerId?: string
}

const peerMetadata = new WeakMap<object, RoomPeer>()

function send(peer: { send: (msg: string) => void }, event: SocketEvent) {
  peer.send(JSON.stringify(event))
}

export default defineWebSocketHandler({
  open(peer) {
    peerMetadata.set(peer as object, { id: nanoid() })
  },

  message(peer, message) {
    try {
      const text = typeof message.text === 'function' ? message.text() : String(message)
      const parsed = JSON.parse(text) as { type?: string; payload?: unknown }

      if (parsed.type !== 'subscribe') {
        send(peer, { type: 'error', payload: { message: 'Unsupported message type' } })
        return
      }

      const payload = wsSubscribeSchema.safeParse(parsed.payload)
      if (!payload.success) {
        send(peer, { type: 'error', payload: { message: payload.error.issues[0]?.message || 'Invalid subscription' } })
        return
      }

      const room = db.select().from(rooms).where(eq(rooms.code, payload.data.roomCode)).get()
      if (!room) {
        send(peer, { type: 'error', payload: { message: 'Room not found' } })
        return
      }

      const player = db
        .select()
        .from(players)
        .where(
          and(
            eq(players.roomId, room.id),
            eq(players.tokenHash, hashToken(payload.data.reconnectToken))
          )
        )
        .get()

      if (!player) {
        send(peer, { type: 'error', payload: { message: 'Unauthorized' } })
        return
      }

      const peerKey = peer as object
      const peerRecord = peerMetadata.get(peerKey) || { id: nanoid() }
      if (peerRecord.roomCode && peerRecord.id) {
        unregisterPeer(peerRecord.id)
      }

      peerRecord.roomCode = room.code
      peerRecord.playerId = player.id
      peerMetadata.set(peerKey, peerRecord)

      registerPeer({
        id: peerRecord.id,
        roomCode: room.code,
        playerId: player.id,
        send(event) {
          send(peer, event)
        }
      })

      const state = buildRoomState(room.code, payload.data.reconnectToken)
      send(peer, { type: 'room_state', payload: state })
    } catch {
      send(peer, { type: 'error', payload: { message: 'Malformed message payload' } })
    }
  },

  close(peer) {
    const peerKey = peer as object
    const peerRecord = peerMetadata.get(peerKey)
    if (peerRecord?.id && peerRecord.roomCode && peerRecord.playerId) {
      unregisterPeer(peerRecord.id)
      broadcast(peerRecord.roomCode, {
        type: 'player_left',
        payload: { playerId: peerRecord.playerId }
      })
    }
    peerMetadata.delete(peerKey)
  }
})
