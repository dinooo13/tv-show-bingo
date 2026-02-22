import { createError, readBody } from 'h3'
import { nanoid } from 'nanoid'
import { createPhraseSetSchema } from '../../shared/schemas'
import { db } from '../db/client'
import { phraseSets, phrases, shows } from '../db/schema'
import { validatePhrasePool } from '../services/rooms'

export default defineEventHandler(async (event) => {
  const payload = createPhraseSetSchema.safeParse(await readBody(event))
  if (!payload.success) {
    throw createError({ statusCode: 400, statusMessage: payload.error.issues[0]?.message || 'Invalid request' })
  }

  const data = payload.data
  const cleanPhrases = validatePhrasePool(data.phrases)
  const now = Date.now()

  const showId = `tmdb_${data.showTmdbId}`
  db.insert(shows)
    .values({
      id: showId,
      tmdbId: data.showTmdbId,
      name: data.showName,
      posterPath: data.showPosterUrl || null,
      firstAirDate: data.showFirstAirDate || null,
      overview: data.showOverview || null,
      createdAt: now
    })
    .onConflictDoUpdate({
      target: shows.tmdbId,
      set: {
        name: data.showName,
        posterPath: data.showPosterUrl || null,
        firstAirDate: data.showFirstAirDate || null,
        overview: data.showOverview || null
      }
    })
    .run()

  const phraseSetId = nanoid()
  db.insert(phraseSets)
    .values({
      id: phraseSetId,
      showId,
      createdAt: now
    })
    .run()

  db.insert(phrases)
    .values(
      cleanPhrases.map((phrase, index) => ({
        id: nanoid(),
        phraseSetId,
        text: phrase.text,
        normalizedText: phrase.normalized,
        position: index,
        createdAt: now
      }))
    )
    .run()

  return {
    phraseSetId,
    phraseCount: cleanPhrases.length
  }
})
