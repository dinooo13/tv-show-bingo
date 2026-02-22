import { z } from 'zod'

export const gameModeSchema = z.enum(['classic_podium', 'most_bingos'])

export const createPhraseSetSchema = z.object({
  showTmdbId: z.number().int().positive(),
  showName: z.string().min(1).max(200),
  showPosterUrl: z.string().url().optional(),
  showFirstAirDate: z.string().max(32).optional(),
  showOverview: z.string().max(2_000).optional(),
  phrases: z.array(z.string().min(1).max(120)).min(35)
})

export const createRoomSchema = z.object({
  phraseSetId: z.string().min(8),
  gameMode: gameModeSchema,
  nickname: z.string().trim().min(2).max(40),
  maxPlayers: z.number().int().min(2).max(12).optional()
})

export const joinRoomSchema = z.object({
  nickname: z.string().trim().min(2).max(40),
  reconnectToken: z.string().min(12).optional()
})

export const toggleMarkSchema = z.object({
  cellIndex: z.number().int().min(0).max(24),
  reconnectToken: z.string().min(12).optional()
})

export const wsSubscribeSchema = z.object({
  roomCode: z.string().length(6),
  reconnectToken: z.string().min(12)
})
