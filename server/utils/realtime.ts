import type { SocketEvent } from '../../shared/types'

type PeerLike = {
  id: string
  roomCode: string
  playerId: string
  send: (event: SocketEvent) => void
}

const rooms = new Map<string, Map<string, PeerLike>>()

export function registerPeer(peer: PeerLike) {
  const bucket = rooms.get(peer.roomCode) || new Map<string, PeerLike>()
  bucket.set(peer.id, peer)
  rooms.set(peer.roomCode, bucket)
}

export function unregisterPeer(peerId: string) {
  for (const [roomCode, peers] of rooms.entries()) {
    if (peers.delete(peerId) && peers.size === 0) {
      rooms.delete(roomCode)
    }
  }
}

export function broadcast(roomCode: string, event: SocketEvent, excludePeerId?: string) {
  const peers = rooms.get(roomCode)
  if (!peers) {
    return
  }

  for (const peer of peers.values()) {
    if (excludePeerId && peer.id === excludePeerId) {
      continue
    }

    peer.send(event)
  }
}
