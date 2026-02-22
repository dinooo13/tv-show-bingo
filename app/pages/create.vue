<script setup lang="ts">
import type { GameMode } from '../../shared/types'

interface ShowResult {
  tmdbId: number
  name: string
  firstAirDate: string | null
  overview: string
  posterUrl: string | null
  savedPhraseSetCount: number
}

interface PhraseSetSummary {
  phraseSetId: string
  createdAt: number
  phraseCount: number
  phrases: string[]
}

const router = useRouter()

const searchQuery = ref('')
const searching = ref(false)
const searchError = ref('')
const showResults = ref<ShowResult[]>([])
const selectedShow = ref<ShowResult | null>(null)

const savedPhraseSets = ref<PhraseSetSummary[]>([])
const loadingSavedPhraseSets = ref(false)
const savedPhraseSetsError = ref('')
const selectedSavedPhraseSetId = ref<string | null>(null)

const form = reactive({
  nickname: '',
  gameMode: 'classic_podium' as GameMode,
  phraseInput: ''
})

const creating = ref(false)
const createError = ref('')

const phraseCount = computed(() => {
  return form.phraseInput
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean).length
})

const selectedSavedPhraseSet = computed(() => {
  return savedPhraseSets.value.find((set) => set.phraseSetId === selectedSavedPhraseSetId.value) || null
})

async function searchShows() {
  searchError.value = ''
  selectedShow.value = null
  selectedSavedPhraseSetId.value = null
  savedPhraseSets.value = []
  savedPhraseSetsError.value = ''
  searching.value = true

  try {
    const response = await $fetch<{ results: ShowResult[] }>('/api/tv/search', {
      query: { q: searchQuery.value }
    })
    showResults.value = response.results
  } catch (error) {
    searchError.value = error instanceof Error ? error.message : 'Could not search shows'
  } finally {
    searching.value = false
  }
}

async function loadSavedPhraseSets(showTmdbId: number) {
  loadingSavedPhraseSets.value = true
  savedPhraseSetsError.value = ''

  try {
    const response = await $fetch<{ phraseSets: PhraseSetSummary[] }>('/api/phrase-sets/by-show', {
      query: { showTmdbId }
    })
    savedPhraseSets.value = response.phraseSets
  } catch (error) {
    savedPhraseSetsError.value = error instanceof Error ? error.message : 'Could not load saved phrase sets'
  } finally {
    loadingSavedPhraseSets.value = false
  }
}

function selectShow(result: ShowResult) {
  selectedShow.value = result
  selectedSavedPhraseSetId.value = null
  savedPhraseSets.value = []
  savedPhraseSetsError.value = ''
  void loadSavedPhraseSets(result.tmdbId)
}

function useSavedPhraseSet(phraseSetId: string) {
  selectedSavedPhraseSetId.value = phraseSetId
}

function useNewPhraseList() {
  selectedSavedPhraseSetId.value = null
}

async function createRoom() {
  if (!selectedShow.value) {
    createError.value = 'Select a show first.'
    return
  }

  createError.value = ''
  creating.value = true

  try {
    let phraseSetId: string

    if (selectedSavedPhraseSetId.value) {
      phraseSetId = selectedSavedPhraseSetId.value
    } else {
      const phrases = form.phraseInput
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)

      const phraseSet = await $fetch<{ phraseSetId: string }>('/api/phrase-sets', {
        method: 'POST',
        body: {
          showTmdbId: selectedShow.value.tmdbId,
          showName: selectedShow.value.name,
          showPosterUrl: selectedShow.value.posterUrl || undefined,
          showFirstAirDate: selectedShow.value.firstAirDate || undefined,
          showOverview: selectedShow.value.overview,
          phrases
        }
      })

      phraseSetId = phraseSet.phraseSetId
    }

    const room = await $fetch<{ roomCode: string; reconnectToken: string }>(`/api/rooms`, {
      method: 'POST',
      body: {
        phraseSetId,
        gameMode: form.gameMode,
        nickname: form.nickname
      }
    })

    const token = useRoomToken(room.roomCode)
    token.setToken(room.reconnectToken)

    await router.push(`/room/${room.roomCode}`)
  } catch (error) {
    createError.value = error instanceof Error ? error.message : 'Could not create room'
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <main class="mx-auto min-h-screen w-full max-w-5xl px-6 py-8">
    <div class="rounded-2xl border border-stone-300 bg-white p-6 shadow-sm">
      <NuxtLink to="/" class="text-sm font-semibold text-amber-700">← Back</NuxtLink>
      <h1 class="mt-2 text-3xl font-black text-stone-900">Create TV Show Bingo Room</h1>

      <section class="mt-6 grid gap-6 lg:grid-cols-2">
        <div class="space-y-4">
          <label class="block">
            <span class="mb-1 block text-sm text-stone-600">Search TV Show</span>
            <div class="flex gap-2">
              <input
                v-model="searchQuery"
                class="w-full rounded-lg border border-stone-300 px-3 py-2 focus:border-amber-600 focus:outline-none"
                placeholder="The Office"
              >
              <button
                class="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                :disabled="searching"
                @click="searchShows"
              >
                {{ searching ? 'Searching...' : 'Search' }}
              </button>
            </div>
          </label>

          <p v-if="searchError" class="text-sm text-red-700">{{ searchError }}</p>

          <ul class="max-h-72 space-y-2 overflow-auto">
            <li
              v-for="result in showResults"
              :key="result.tmdbId"
              class="rounded-lg border p-3"
              :class="selectedShow?.tmdbId === result.tmdbId ? 'border-amber-600 bg-amber-50' : 'border-stone-200 bg-white'"
            >
              <button class="w-full text-left" @click="selectShow(result)">
                <div class="flex items-start justify-between gap-2">
                  <p class="font-semibold text-stone-900">{{ result.name }}</p>
                  <span
                    v-if="result.savedPhraseSetCount > 0"
                    class="rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-800"
                  >
                    {{ result.savedPhraseSetCount }} saved sets
                  </span>
                </div>
                <p class="text-xs text-stone-500">{{ result.firstAirDate || 'Unknown year' }}</p>
                <p class="mt-1 line-clamp-2 text-sm text-stone-600">{{ result.overview || 'No overview' }}</p>
              </button>
            </li>
          </ul>

          <div v-if="selectedShow" class="rounded-lg border border-stone-200 bg-stone-50 p-4">
            <p class="text-sm font-semibold text-stone-800">Saved phrase sets for {{ selectedShow.name }}</p>

            <p v-if="loadingSavedPhraseSets" class="mt-2 text-sm text-stone-500">Loading saved phrase sets...</p>
            <p v-else-if="savedPhraseSetsError" class="mt-2 text-sm text-red-700">{{ savedPhraseSetsError }}</p>
            <p v-else-if="savedPhraseSets.length === 0" class="mt-2 text-sm text-stone-500">No saved phrase sets yet.</p>

            <ul v-else class="mt-3 max-h-72 space-y-2 overflow-auto">
              <li
                v-for="set in savedPhraseSets"
                :key="set.phraseSetId"
                class="rounded-lg border p-3"
                :class="selectedSavedPhraseSetId === set.phraseSetId ? 'border-amber-600 bg-amber-50' : 'border-stone-200 bg-white'"
              >
                <div class="flex items-center justify-between gap-2">
                  <p class="text-sm font-semibold text-stone-900">{{ set.phraseCount }} phrases</p>
                  <button
                    type="button"
                    class="rounded-md bg-stone-900 px-3 py-1 text-xs font-semibold text-white"
                    @click="useSavedPhraseSet(set.phraseSetId)"
                  >
                    Use this set
                  </button>
                </div>
                <p class="mt-1 text-xs text-stone-500">Saved {{ new Date(set.createdAt).toLocaleString() }}</p>
                <p class="mt-2 text-xs text-stone-600">{{ set.phrases.slice(0, 3).join(' • ') }}</p>
              </li>
            </ul>
          </div>
        </div>

        <form class="space-y-4" @submit.prevent="createRoom">
          <label class="block">
            <span class="mb-1 block text-sm text-stone-600">Host Nickname</span>
            <input
              v-model="form.nickname"
              class="w-full rounded-lg border border-stone-300 px-3 py-2 focus:border-amber-600 focus:outline-none"
              placeholder="Saul Goodman"
            >
          </label>

          <label class="block">
            <span class="mb-1 block text-sm text-stone-600">Mode</span>
            <select
              v-model="form.gameMode"
              class="w-full rounded-lg border border-stone-300 px-3 py-2 focus:border-amber-600 focus:outline-none"
            >
              <option value="classic_podium">Classic Podium (Top 3 wins)</option>
              <option value="most_bingos">Most Bingos (Host ends round)</option>
            </select>
          </label>

          <div v-if="selectedSavedPhraseSet" class="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <p class="text-sm font-semibold text-emerald-800">
              Using saved phrase set ({{ selectedSavedPhraseSet.phraseCount }} phrases)
            </p>
            <p class="mt-1 text-xs text-emerald-700">
              {{ selectedSavedPhraseSet.phrases.slice(0, 5).join(' • ') }}
            </p>
            <button
              type="button"
              class="mt-2 text-xs font-semibold text-emerald-800 underline"
              @click="useNewPhraseList"
            >
              Use a new phrase list instead
            </button>
          </div>

          <label v-else class="block">
            <span class="mb-1 block text-sm text-stone-600">Phrases (one per line, min 35)</span>
            <textarea
              v-model="form.phraseInput"
              rows="14"
              class="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm focus:border-amber-600 focus:outline-none"
              placeholder="I am the danger\nThat's what she said\n..."
            />
            <p class="mt-2 text-sm text-stone-500">Current phrase lines: {{ phraseCount }}</p>
          </label>

          <p v-if="createError" class="text-sm text-red-700">{{ createError }}</p>

          <button
            type="submit"
            class="w-full rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
            :disabled="creating || !selectedShow"
          >
            {{ creating ? 'Creating...' : selectedSavedPhraseSet ? 'Create Room from Saved Set' : 'Create Room' }}
          </button>
        </form>
      </section>

      <p class="mt-6 text-xs text-stone-500">Uses TMDB API for show search. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </div>
  </main>
</template>
