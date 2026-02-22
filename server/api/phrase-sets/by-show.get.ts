import { asc, desc, eq } from 'drizzle-orm'
import { createError, getQuery } from 'h3'
import { db } from '../../db/client'
import { phraseSets, phrases, shows } from '../../db/schema'

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const rawTmdbId = query.showTmdbId
  const tmdbId = typeof rawTmdbId === 'string' ? Number.parseInt(rawTmdbId, 10) : NaN

  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'showTmdbId must be a positive integer' })
  }

  const show = db.select().from(shows).where(eq(shows.tmdbId, tmdbId)).get()
  if (!show) {
    return { phraseSets: [] }
  }

  const sets = db
    .select()
    .from(phraseSets)
    .where(eq(phraseSets.showId, show.id))
    .orderBy(desc(phraseSets.createdAt))
    .all()

  const hydrated = sets.map((set) => {
    const setPhrases = db
      .select({ text: phrases.text })
      .from(phrases)
      .where(eq(phrases.phraseSetId, set.id))
      .orderBy(asc(phrases.position))
      .all()

    return {
      phraseSetId: set.id,
      createdAt: set.createdAt,
      phraseCount: setPhrases.length,
      phrases: setPhrases.map((phrase) => phrase.text)
    }
  })

  return {
    phraseSets: hydrated
  }
})
