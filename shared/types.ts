export type GameMode = 'classic_podium' | 'most_bingos'
export type RoomStatus = 'lobby' | 'active' | 'finished'

export interface CreateRoomInput {
  phraseSetId: string
  gameMode: GameMode
  nickname: string
  maxPlayers?: number
}

export interface PlayerScore {
  playerId: string
  nickname: string
  isHost: boolean
  currentLines: number
  peakLines: number
}

export interface RoomWinner {
  playerId: string
  nickname: string
  rank?: 1 | 2 | 3
  shared?: boolean
  score?: number
  wonAt: number
}

export interface RoomState {
  room: {
    id: string
    code: string
    status: RoomStatus
    gameMode: GameMode
    podiumSize: number
    maxPlayers: number
    hostPlayerId: string | null
    phraseSetId: string
  }
  me: {
    playerId: string
    nickname: string
    token: string
    isHost: boolean
  } | null
  board: {
    cells: Array<{ index: number; phraseId: string; text: string }>
    marked: number[]
  } | null
  players: PlayerScore[]
  winners: RoomWinner[]
}

export type SocketEvent =
  | { type: 'room_state'; payload: RoomState }
  | { type: 'player_joined'; payload: { playerId: string; nickname: string } }
  | { type: 'player_left'; payload: { playerId: string } }
  | { type: 'mark_toggled'; payload: { playerId: string; cellIndex: number; marked: boolean } }
  | { type: 'score_updated'; payload: { players: PlayerScore[] } }
  | { type: 'winner_recorded'; payload: RoomWinner }
  | { type: 'room_finished'; payload: { winners: RoomWinner[]; status: RoomStatus } }
  | { type: 'error'; payload: { message: string } }
