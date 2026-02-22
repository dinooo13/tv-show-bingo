import { inArray } from 'drizzle-orm'
import { createError, getQuery } from 'h3'
import { db } from '../../db/client'
import { phraseSets, shows } from '../../db/schema'

interface TmdbResult {
  id: number
  name: string
  first_air_date?: string
  overview?: string
  poster_path?: string
}

interface TmdbSearchResponse {
  results: TmdbResult[]
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const q = typeof query.q === 'string' ? query.q.trim() : ''

  if (q.length < 2) {
    throw createError({ statusCode: 400, statusMessage: 'Query must be at least 2 characters' })
  }

  const config = useRuntimeConfig(event)
  const readToken = config.tmdbReadToken
  const apiKey = config.tmdbApiKey

  if (!readToken && !apiKey) {
    throw createError({ statusCode: 500, statusMessage: 'TMDB credentials are not configured' })
  }

  const searchUrl = new URL('https://api.themoviedb.org/3/search/tv')
  searchUrl.searchParams.set('query', q)
  searchUrl.searchParams.set('include_adult', 'false')
  searchUrl.searchParams.set('language', 'en-US')
  searchUrl.searchParams.set('page', '1')

  const headers: Record<string, string> = { accept: 'application/json' }
  if (readToken) {
    headers.authorization = `Bearer ${readToken}`
  } else if (apiKey) {
    searchUrl.searchParams.set('api_key', apiKey)
  }

  const response = await fetch(searchUrl, { headers })
  if (!response.ok) {
    throw createError({
      statusCode: 502,
      statusMessage: `TMDB request failed (${response.status})`
    })
  }

  const payload = (await response.json()) as TmdbSearchResponse
  const baseResults = payload.results.slice(0, 10).map((show) => ({
    tmdbId: show.id,
    name: show.name,
    firstAirDate: show.first_air_date || null,
    overview: show.overview || '',
    posterUrl: show.poster_path ? `https://image.tmdb.org/t/p/w342${show.poster_path}` : null
  }))

  const savedCountByTmdbId = new Map<number, number>()
  const tmdbIds = baseResults.map((result) => result.tmdbId)

  if (tmdbIds.length > 0) {
    const localShows = db
      .select({ id: shows.id, tmdbId: shows.tmdbId })
      .from(shows)
      .where(inArray(shows.tmdbId, tmdbIds))
      .all()

    const showIds = localShows.map((show) => show.id)
    if (showIds.length > 0) {
      const setRows = db
        .select({ showId: phraseSets.showId })
        .from(phraseSets)
        .where(inArray(phraseSets.showId, showIds))
        .all()

      const countByShowId = new Map<string, number>()
      for (const row of setRows) {
        countByShowId.set(row.showId, (countByShowId.get(row.showId) || 0) + 1)
      }

      for (const localShow of localShows) {
        savedCountByTmdbId.set(localShow.tmdbId, countByShowId.get(localShow.id) || 0)
      }
    }
  }

  return {
    results: baseResults.map((result) => ({
      ...result,
      savedPhraseSetCount: savedCountByTmdbId.get(result.tmdbId) || 0
    }))
  }
})
