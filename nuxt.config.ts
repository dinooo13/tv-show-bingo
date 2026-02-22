import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()]
  },
  nitro: {
    experimental: {
      websocket: true
    }
  },
  runtimeConfig: {
    tmdbReadToken: process.env.TMDB_READ_TOKEN || '',
    tmdbApiKey: process.env.TMDB_API_KEY || '',
    dbFile: process.env.DB_FILE || 'data/bingo.sqlite'
  },
  typescript: {
    strict: true
  }
})
