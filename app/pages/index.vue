<script setup lang="ts">
const router = useRouter()

const joinForm = reactive({
  roomCode: '',
  nickname: ''
})
const joinError = ref('')
const joinLoading = ref(false)

async function joinRoom() {
  joinError.value = ''
  joinLoading.value = true

  try {
    const roomCode = joinForm.roomCode.trim().toUpperCase()
    const result = await $fetch<{ reconnectToken: string }>(`/api/rooms/${roomCode}/join`, {
      method: 'POST',
      body: {
        nickname: joinForm.nickname
      }
    })

    const token = useRoomToken(roomCode)
    token.setToken(result.reconnectToken)

    await router.push(`/room/${roomCode}`)
  } catch (error) {
    joinError.value = error instanceof Error ? error.message : 'Could not join room'
  } finally {
    joinLoading.value = false
  }
}
</script>

<template>
  <main class="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 py-10">
    <section class="grid gap-6 md:grid-cols-2">
      <article class="rounded-2xl border border-stone-300 bg-white/80 p-8 shadow-sm backdrop-blur">
        <p class="text-sm font-medium uppercase tracking-[0.2em] text-amber-700">TV Show Bingo</p>
        <h1 class="mt-3 text-4xl font-black text-stone-900">Catchphrases, chaos, and live multiplayer cards.</h1>
        <p class="mt-4 text-stone-600">
          Pick a show, build a phrase pool, and run a room with unique cards for everyone watching.
        </p>
        <NuxtLink
          to="/create"
          class="mt-8 inline-flex items-center rounded-lg bg-amber-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-700"
        >
          Create a Room
        </NuxtLink>
      </article>

      <article class="rounded-2xl border border-stone-300 bg-white p-8 shadow-sm">
        <h2 class="text-xl font-semibold text-stone-900">Join a Room</h2>
        <form class="mt-4 space-y-4" @submit.prevent="joinRoom">
          <label class="block">
            <span class="mb-1 block text-sm text-stone-600">Room Code</span>
            <input
              v-model="joinForm.roomCode"
              maxlength="6"
              class="w-full rounded-lg border border-stone-300 px-3 py-2 uppercase focus:border-amber-600 focus:outline-none"
              placeholder="ABC123"
            >
          </label>

          <label class="block">
            <span class="mb-1 block text-sm text-stone-600">Nickname</span>
            <input
              v-model="joinForm.nickname"
              maxlength="40"
              class="w-full rounded-lg border border-stone-300 px-3 py-2 focus:border-amber-600 focus:outline-none"
              placeholder="Walter White"
            >
          </label>

          <p v-if="joinError" class="text-sm text-red-700">{{ joinError }}</p>

          <button
            type="submit"
            class="w-full rounded-lg bg-stone-900 px-4 py-2 font-semibold text-white transition hover:bg-stone-700 disabled:opacity-60"
            :disabled="joinLoading"
          >
            {{ joinLoading ? 'Joining...' : 'Join Room' }}
          </button>
        </form>
      </article>
    </section>
  </main>
</template>
