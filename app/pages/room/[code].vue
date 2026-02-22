<script setup lang="ts">
import type { RoomState, SocketEvent } from '../../../shared/types'

const route = useRoute()
const roomCode = computed(() => String(route.params.code || '').toUpperCase())
const tokenStore = computed(() => useRoomToken(roomCode.value))

const state = ref<RoomState | null>(null)
const error = ref('')
const joining = ref(false)
const loading = ref(true)
const joinNickname = ref('')
let socket: WebSocket | null = null

const token = ref<string | null>(null)

const me = computed(() => state.value?.me ?? null)

function connectSocket() {
  if (!process.client || !token.value) {
    return
  }

  if (socket) {
    socket.close()
  }

  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
  socket = new WebSocket(`${protocol}://${window.location.host}/api/ws`)

  socket.onopen = () => {
    socket?.send(
      JSON.stringify({
        type: 'subscribe',
        payload: {
          roomCode: roomCode.value,
          reconnectToken: token.value
        }
      })
    )
  }

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data) as SocketEvent

    if (message.type === 'room_state') {
      state.value = message.payload
      return
    }

    if (message.type === 'error') {
      error.value = message.payload.message
    }
  }
}

async function loadState() {
  if (!token.value) {
    loading.value = false
    return
  }

  try {
    state.value = await $fetch<RoomState>(`/api/rooms/${roomCode.value}/state`, {
      headers: {
        'x-player-token': token.value
      }
    })
    connectSocket()
  } catch (loadError) {
    error.value = loadError instanceof Error ? loadError.message : 'Could not load room'
  } finally {
    loading.value = false
  }
}

async function joinRoom() {
  joining.value = true
  error.value = ''

  try {
    const joined = await $fetch<{ reconnectToken: string; state: RoomState }>(`/api/rooms/${roomCode.value}/join`, {
      method: 'POST',
      body: {
        nickname: joinNickname.value
      }
    })

    token.value = joined.reconnectToken
    tokenStore.value.setToken(joined.reconnectToken)
    state.value = joined.state
    connectSocket()
  } catch (joinError) {
    error.value = joinError instanceof Error ? joinError.message : 'Join failed'
  } finally {
    joining.value = false
  }
}

async function toggle(index: number) {
  if (!token.value || !state.value || state.value.room.status !== 'active') {
    return
  }

  try {
    state.value = await $fetch<RoomState>(`/api/rooms/${roomCode.value}/mark`, {
      method: 'POST',
      headers: {
        'x-player-token': token.value
      },
      body: {
        cellIndex: index
      }
    })
  } catch (toggleError) {
    error.value = toggleError instanceof Error ? toggleError.message : 'Could not toggle cell'
  }
}

async function startRoom() {
  if (!token.value) {
    return
  }

  try {
    const response = await $fetch<{ state: RoomState }>(`/api/rooms/${roomCode.value}/start`, {
      method: 'POST',
      headers: {
        'x-player-token': token.value
      }
    })

    state.value = response.state
  } catch (startError) {
    error.value = startError instanceof Error ? startError.message : 'Could not start room'
  }
}

async function endRoom() {
  if (!token.value) {
    return
  }

  try {
    const response = await $fetch<{ state: RoomState }>(`/api/rooms/${roomCode.value}/end`, {
      method: 'POST',
      headers: {
        'x-player-token': token.value
      }
    })

    state.value = response.state
  } catch (endError) {
    error.value = endError instanceof Error ? endError.message : 'Could not end room'
  }
}

const sortedPlayers = computed(() => {
  if (!state.value) {
    return []
  }

  return [...state.value.players].sort((a, b) => {
    if (b.peakLines !== a.peakLines) {
      return b.peakLines - a.peakLines
    }
    return b.currentLines - a.currentLines
  })
})

onMounted(() => {
  token.value = tokenStore.value.getToken()
  loadState()
})

onBeforeUnmount(() => {
  socket?.close()
})
</script>

<template>
  <main class="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
    <NuxtLink to="/" class="text-sm font-semibold text-amber-700">← Home</NuxtLink>

    <div v-if="loading" class="mt-6 rounded-xl border border-stone-300 bg-white p-6">Loading room...</div>

    <section v-else-if="!token" class="mt-6 rounded-xl border border-stone-300 bg-white p-6">
      <h1 class="text-2xl font-black text-stone-900">Join Room {{ roomCode }}</h1>
      <form class="mt-4 max-w-sm space-y-3" @submit.prevent="joinRoom">
        <input
          v-model="joinNickname"
          class="w-full rounded-lg border border-stone-300 px-3 py-2"
          placeholder="Nickname"
        >
        <button
          type="submit"
          class="w-full rounded-lg bg-stone-900 px-4 py-2 font-semibold text-white"
          :disabled="joining"
        >
          {{ joining ? 'Joining...' : 'Join' }}
        </button>
      </form>
      <p v-if="error" class="mt-2 text-sm text-red-700">{{ error }}</p>
    </section>

    <section v-else-if="state" class="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div class="space-y-4">
        <div class="rounded-xl border border-stone-300 bg-white p-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 class="text-2xl font-black text-stone-900">Room {{ state.room.code }}</h1>
              <p class="text-sm text-stone-600">
                Mode: {{ state.room.gameMode === 'classic_podium' ? 'Classic Podium' : 'Most Bingos' }}
              </p>
            </div>
            <span
              class="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide"
              :class="
                state.room.status === 'lobby'
                  ? 'bg-blue-100 text-blue-800'
                  : state.room.status === 'active'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-stone-200 text-stone-700'
              "
            >
              {{ state.room.status }}
            </span>
          </div>

          <div class="mt-4 flex flex-wrap gap-2" v-if="me?.isHost">
            <button
              v-if="state.room.status === 'lobby'"
              class="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white"
              @click="startRoom"
            >
              Start Room
            </button>
            <button
              v-if="state.room.status === 'active' && state.room.gameMode === 'most_bingos'"
              class="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white"
              @click="endRoom"
            >
              End Round
            </button>
          </div>
        </div>

        <div class="rounded-xl border border-stone-300 bg-white p-4" v-if="state.board">
          <BingoBoard
            :cells="state.board.cells"
            :marked="state.board.marked"
            :disabled="state.room.status !== 'active'"
            @toggle="toggle"
          />
        </div>

        <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
      </div>

      <aside class="space-y-4">
        <div class="rounded-xl border border-stone-300 bg-white p-4">
          <h2 class="text-lg font-semibold text-stone-900">Leaderboard</h2>
          <ul class="mt-3 space-y-2">
            <li
              v-for="player in sortedPlayers"
              :key="player.playerId"
              class="rounded-lg border border-stone-200 px-3 py-2"
            >
              <p class="font-semibold text-stone-900">
                {{ player.nickname }}
                <span v-if="player.isHost" class="text-xs text-amber-700">(host)</span>
              </p>
              <p class="text-xs text-stone-600">Current lines: {{ player.currentLines }}</p>
              <p class="text-xs text-stone-600">Peak lines: {{ player.peakLines }}</p>
            </li>
          </ul>
        </div>

        <div class="rounded-xl border border-stone-300 bg-white p-4">
          <h2 class="text-lg font-semibold text-stone-900">Winners</h2>
          <p v-if="state.winners.length === 0" class="mt-2 text-sm text-stone-500">No winners yet.</p>
          <ul v-else class="mt-3 space-y-2">
            <li
              v-for="winner in state.winners"
              :key="winner.playerId"
              class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2"
            >
              <p class="font-semibold text-stone-900">{{ winner.nickname }}</p>
              <p class="text-xs text-stone-700">
                <span v-if="winner.rank">Rank #{{ winner.rank }}</span>
                <span v-else-if="winner.shared">Shared winner</span>
                <span v-if="winner.score !== undefined"> · Score {{ winner.score }}</span>
              </p>
            </li>
          </ul>
        </div>
      </aside>
    </section>
  </main>
</template>
