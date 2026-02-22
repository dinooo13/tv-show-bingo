import { and, asc, eq } from 'drizzle-orm'
import { createError } from 'h3'
import { nanoid } from 'nanoid'
import type { GameMode, RoomState } from '../../shared/types'
import { db } from '../db/client'
import { cards, marks, phraseSets, phrases, players, rooms, winners } from '../db/schema'
import { countCompletedLines } from '../utils/bingo'
import { generateUniqueCard } from '../utils/card'
import { dedupePhrases } from '../utils/phrases'
import { generateRoomCode } from '../utils/roomCode'
import { generateReconnectToken, hashToken } from '../utils/tokens'
import { buildRoomState } from './room-state'

function assertRoomMode(mode: string): asserts mode is GameMode {
  if (mode !== 'classic_podium' && mode !== 'most_bingos') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid game mode' })
  }
}

function findRoomByCode(code: string) {
  const room = db.select().from(rooms).where(eq(rooms.code, code.toUpperCase())).get()
  if (!room) {
    throw createError({ statusCode: 404, statusMessage: 'Room not found' })
  }

  assertRoomMode(room.gameMode)
  return room
}

function findPlayerByToken(roomId: string, reconnectToken: string) {
  const tokenHash = hashToken(reconnectToken)
  const player = db
    .select()
    .from(players)
    .where(and(eq(players.roomId, roomId), eq(players.tokenHash, tokenHash)))
    .get()

  if (!player) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid player token' })
  }

  return player
}

function createCardForPlayer(roomId: string, playerId: string, phraseSetId: string) {
  const phraseRows = db
    .select({ id: phrases.id })
    .from(phrases)
    .where(eq(phrases.phraseSetId, phraseSetId))
    .orderBy(asc(phrases.position))
    .all()

  if (phraseRows.length < 25) {
    throw createError({ statusCode: 400, statusMessage: 'Phrase set must include at least 25 phrases' })
  }

  const existingSignatures = new Set(
    db
      .select({ signature: cards.signature })
      .from(cards)
      .where(eq(cards.roomId, roomId))
      .all()
      .map((entry) => entry.signature)
  )

  const card = generateUniqueCard(
    phraseRows.map((row) => row.id),
    roomId,
    playerId,
    existingSignatures
  )

  db.insert(cards).values({
    id: nanoid(),
    roomId,
    playerId,
    signature: card.signature,
    cellsJson: JSON.stringify(card.cells),
    createdAt: Date.now()
  }).run()
}

function createPlayer(roomId: string, nickname: string, isHost = false) {
  const reconnectToken = generateReconnectToken()
  const playerId = nanoid()

  db.insert(players)
    .values({
      id: playerId,
      roomId,
      nickname,
      tokenHash: hashToken(reconnectToken),
      isHost: isHost ? 1 : 0,
      joinedAt: Date.now()
    })
    .run()

  return { playerId, reconnectToken }
}

export function validatePhrasePool(phrasesInput: string[]) {
  const clean = dedupePhrases(phrasesInput)
  if (clean.length < 35) {
    throw createError({ statusCode: 400, statusMessage: 'At least 35 unique phrases are required' })
  }

  return clean
}

export function createRoom(input: {
  phraseSetId: string
  gameMode: GameMode
  nickname: string
  maxPlayers?: number
}) {
  const phraseSet = db.select().from(phraseSets).where(eq(phraseSets.id, input.phraseSetId)).get()
  if (!phraseSet) {
    throw createError({ statusCode: 404, statusMessage: 'Phrase set not found' })
  }

  const phraseCount = db
    .select({ count: phrases.id })
    .from(phrases)
    .where(eq(phrases.phraseSetId, input.phraseSetId))
    .all().length

  if (phraseCount < 35) {
    throw createError({ statusCode: 400, statusMessage: 'Phrase set must have at least 35 phrases' })
  }

  let code = ''
  for (let i = 0; i < 10; i += 1) {
    const candidate = generateRoomCode()
    const exists = db.select({ id: rooms.id }).from(rooms).where(eq(rooms.code, candidate)).get()
    if (!exists) {
      code = candidate
      break
    }
  }

  if (!code) {
    throw createError({ statusCode: 500, statusMessage: 'Could not allocate room code' })
  }

  const roomId = nanoid()
  db.insert(rooms)
    .values({
      id: roomId,
      code,
      phraseSetId: phraseSet.id,
      status: 'lobby',
      gameMode: input.gameMode,
      podiumSize: 3,
      maxPlayers: input.maxPlayers || 12,
      createdAt: Date.now()
    })
    .run()

  const host = createPlayer(roomId, input.nickname, true)
  createCardForPlayer(roomId, host.playerId, phraseSet.id)

  db.update(rooms).set({ hostPlayerId: host.playerId }).where(eq(rooms.id, roomId)).run()

  return {
    roomCode: code,
    playerId: host.playerId,
    reconnectToken: host.reconnectToken
  }
}

export function joinRoom(roomCode: string, input: { nickname: string; reconnectToken?: string | undefined }) {
  const room = findRoomByCode(roomCode)

  if (room.status === 'finished') {
    throw createError({ statusCode: 409, statusMessage: 'Room is already finished' })
  }

  if (input.reconnectToken) {
    const tokenHash = hashToken(input.reconnectToken)
    const existing = db
      .select()
      .from(players)
      .where(and(eq(players.roomId, room.id), eq(players.tokenHash, tokenHash)))
      .get()

    if (existing) {
      return {
        roomCode: room.code,
        playerId: existing.id,
        reconnectToken: input.reconnectToken,
        reconnected: true
      }
    }
  }

  const playerCount = db.select({ id: players.id }).from(players).where(eq(players.roomId, room.id)).all().length
  if (playerCount >= room.maxPlayers) {
    throw createError({ statusCode: 409, statusMessage: 'Room is full' })
  }

  const created = createPlayer(room.id, input.nickname)
  createCardForPlayer(room.id, created.playerId, room.phraseSetId)

  return {
    roomCode: room.code,
    playerId: created.playerId,
    reconnectToken: created.reconnectToken,
    reconnected: false
  }
}

export function startRoom(roomCode: string, reconnectToken: string) {
  const room = findRoomByCode(roomCode)
  if (room.status !== 'lobby') {
    throw createError({ statusCode: 409, statusMessage: 'Room has already started' })
  }

  const player = findPlayerByToken(room.id, reconnectToken)
  if (room.hostPlayerId !== player.id) {
    throw createError({ statusCode: 403, statusMessage: 'Only host can start the room' })
  }

  db.update(rooms)
    .set({
      status: 'active',
      startedAt: Date.now()
    })
    .where(eq(rooms.id, room.id))
    .run()
}

export function endRoom(roomCode: string, reconnectToken: string) {
  const room = findRoomByCode(roomCode)
  if (room.gameMode !== 'most_bingos') {
    throw createError({ statusCode: 409, statusMessage: 'Manual end only applies to most_bingos mode' })
  }
  if (room.status !== 'active') {
    throw createError({ statusCode: 409, statusMessage: 'Room is not active' })
  }

  const player = findPlayerByToken(room.id, reconnectToken)
  if (room.hostPlayerId !== player.id) {
    throw createError({ statusCode: 403, statusMessage: 'Only host can end the room' })
  }

  const roomPlayers = db.select().from(players).where(eq(players.roomId, room.id)).all()
  const maxScore = Math.max(...roomPlayers.map((row) => row.peakLineCount), 0)
  const now = Date.now()

  for (const candidate of roomPlayers.filter((row) => row.peakLineCount === maxScore)) {
    const alreadyWinner = db
      .select({ id: winners.id })
      .from(winners)
      .where(and(eq(winners.roomId, room.id), eq(winners.playerId, candidate.id)))
      .get()

    if (!alreadyWinner) {
      db.insert(winners)
        .values({
          id: nanoid(),
          roomId: room.id,
          playerId: candidate.id,
          shared: 1,
          score: maxScore,
          wonAt: now
        })
        .run()
    }
  }

  db.update(rooms)
    .set({
      status: 'finished',
      finishedAt: now
    })
    .where(eq(rooms.id, room.id))
    .run()
}

export function toggleMark(roomCode: string, reconnectToken: string, cellIndex: number): {
  state: RoomState
  changed: { playerId: string; cellIndex: number; marked: boolean }
  winnerRecorded?: RoomState['winners'][number]
  roomFinished?: { winners: RoomState['winners']; status: RoomState['room']['status'] }
} {
  const room = findRoomByCode(roomCode)
  if (room.status !== 'active') {
    throw createError({ statusCode: 409, statusMessage: 'Room is not active' })
  }

  const player = findPlayerByToken(room.id, reconnectToken)
  const playerCard = db.select().from(cards).where(eq(cards.playerId, player.id)).get()

  if (!playerCard) {
    throw createError({ statusCode: 409, statusMessage: 'Player card is missing' })
  }

  if (cellIndex < 0 || cellIndex > 24) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid cell index' })
  }

  const existingMark = db
    .select()
    .from(marks)
    .where(and(eq(marks.roomId, room.id), eq(marks.playerId, player.id), eq(marks.cellIndex, cellIndex)))
    .get()

  let marked = true
  if (existingMark) {
    db.delete(marks)
      .where(and(eq(marks.roomId, room.id), eq(marks.playerId, player.id), eq(marks.cellIndex, cellIndex)))
      .run()
    marked = false
  } else {
    db.insert(marks)
      .values({
        roomId: room.id,
        playerId: player.id,
        cellIndex,
        createdAt: Date.now()
      })
      .run()
  }

  const currentMarks = db
    .select({ cellIndex: marks.cellIndex })
    .from(marks)
    .where(and(eq(marks.roomId, room.id), eq(marks.playerId, player.id)))
    .all()
    .map((row) => row.cellIndex)

  const currentLines = countCompletedLines(currentMarks)
  let playerRow = db.select().from(players).where(eq(players.id, player.id)).get()

  if (!playerRow) {
    throw createError({ statusCode: 500, statusMessage: 'Player missing after mark update' })
  }

  if (currentLines > playerRow.peakLineCount) {
    db.update(players)
      .set({
        peakLineCount: currentLines,
        firstReachedPeakAt: playerRow.firstReachedPeakAt ?? Date.now()
      })
      .where(eq(players.id, player.id))
      .run()

    playerRow = db.select().from(players).where(eq(players.id, player.id)).get()
    if (!playerRow) {
      throw createError({ statusCode: 500, statusMessage: 'Player update failed' })
    }
  }

  let winnerRecorded: RoomState['winners'][number] | undefined
  let roomFinished: { winners: RoomState['winners']; status: RoomState['room']['status'] } | undefined

  if (room.gameMode === 'classic_podium' && currentLines > 0) {
    const alreadyWinner = db
      .select({ id: winners.id })
      .from(winners)
      .where(and(eq(winners.roomId, room.id), eq(winners.playerId, player.id)))
      .get()

    if (!alreadyWinner) {
      const existingWinners = db.select().from(winners).where(eq(winners.roomId, room.id)).all()
      const nextRank = existingWinners.length + 1

      if (nextRank <= room.podiumSize) {
        db.insert(winners)
          .values({
            id: nanoid(),
            roomId: room.id,
            playerId: player.id,
            rank: nextRank,
            shared: 0,
            wonAt: Date.now()
          })
          .run()

        winnerRecorded = {
          playerId: player.id,
          nickname: player.nickname,
          rank: nextRank as 1 | 2 | 3,
          wonAt: Date.now()
        }

        if (nextRank >= room.podiumSize) {
          db.update(rooms)
            .set({
              status: 'finished',
              finishedAt: Date.now()
            })
            .where(eq(rooms.id, room.id))
            .run()
        }
      }
    }
  }

  const state = db.transaction(() => buildRoomState(room.code, reconnectToken))

  if (state.room.status === 'finished') {
    roomFinished = {
      winners: state.winners,
      status: state.room.status
    }
  }

  return {
    state,
    changed: { playerId: player.id, cellIndex, marked },
    winnerRecorded,
    roomFinished
  }
}
