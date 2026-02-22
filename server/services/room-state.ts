import { and, asc, eq, inArray } from 'drizzle-orm'
import { createError } from 'h3'
import type { RoomState } from '../../shared/types'
import { db } from '../db/client'
import { cards, marks, phrases, players, rooms, winners } from '../db/schema'
import { countCompletedLines } from '../utils/bingo'
import { hashToken } from '../utils/tokens'

export function buildRoomState(roomCode: string, reconnectToken?: string | null): RoomState {
  const room = db.select().from(rooms).where(eq(rooms.code, roomCode)).get()

  if (!room) {
    throw createError({ statusCode: 404, statusMessage: 'Room not found' })
  }

  const roomPlayers = db
    .select()
    .from(players)
    .where(eq(players.roomId, room.id))
    .orderBy(asc(players.joinedAt))
    .all()

  const roomMarks = db.select().from(marks).where(eq(marks.roomId, room.id)).all()
  const roomWinners = db.select().from(winners).where(eq(winners.roomId, room.id)).orderBy(asc(winners.wonAt)).all()

  const marksByPlayer = new Map<string, number[]>()
  for (const mark of roomMarks) {
    const list = marksByPlayer.get(mark.playerId) || []
    list.push(mark.cellIndex)
    marksByPlayer.set(mark.playerId, list)
  }

  const playersById = new Map(roomPlayers.map((player) => [player.id, player]))

  const playerScores = roomPlayers.map((player) => {
    const marked = marksByPlayer.get(player.id) || []
    return {
      playerId: player.id,
      nickname: player.nickname,
      isHost: player.isHost === 1,
      currentLines: countCompletedLines(marked),
      peakLines: player.peakLineCount
    }
  })

  let me: RoomState['me'] = null
  let board: RoomState['board'] = null

  if (reconnectToken) {
    const tokenHash = hashToken(reconnectToken)
    const mePlayer = db
      .select()
      .from(players)
      .where(and(eq(players.roomId, room.id), eq(players.tokenHash, tokenHash)))
      .get()

    if (mePlayer) {
      const card = db.select().from(cards).where(eq(cards.playerId, mePlayer.id)).get()
      const marked = marksByPlayer.get(mePlayer.id) || []

      if (card) {
        const phraseIds = JSON.parse(card.cellsJson) as string[]
        const phraseRows = phraseIds.length
          ? db.select().from(phrases).where(inArray(phrases.id, phraseIds)).all()
          : []

        const textByPhraseId = new Map(phraseRows.map((row) => [row.id, row.text]))

        board = {
          cells: phraseIds.map((phraseId, index) => ({
            index,
            phraseId,
            text: textByPhraseId.get(phraseId) || 'Unknown phrase'
          })),
          marked
        }
      }

      me = {
        playerId: mePlayer.id,
        nickname: mePlayer.nickname,
        token: reconnectToken,
        isHost: mePlayer.isHost === 1
      }
    }
  }

  const mappedWinners = roomWinners
    .map((winner) => {
      const player = playersById.get(winner.playerId)
      if (!player) {
        return null
      }

      return {
        playerId: winner.playerId,
        nickname: player.nickname,
        rank: winner.rank ? (winner.rank as 1 | 2 | 3) : undefined,
        shared: winner.shared === 1,
        score: winner.score ?? undefined,
        wonAt: winner.wonAt
      }
    })
    .filter((winner): winner is NonNullable<typeof winner> => winner !== null)

  return {
    room: {
      id: room.id,
      code: room.code,
      status: room.status as RoomState['room']['status'],
      gameMode: room.gameMode as RoomState['room']['gameMode'],
      podiumSize: room.podiumSize,
      maxPlayers: room.maxPlayers,
      hostPlayerId: room.hostPlayerId,
      phraseSetId: room.phraseSetId
    },
    me,
    board,
    players: playerScores,
    winners: mappedWinners
  }
}
