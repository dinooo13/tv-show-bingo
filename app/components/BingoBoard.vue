<script setup lang="ts">
interface BoardCell {
  index: number
  phraseId: string
  text: string
}

const props = defineProps<{
  cells: BoardCell[]
  marked: number[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  toggle: [index: number]
}>()

const markedSet = computed(() => new Set(props.marked))
</script>

<template>
  <div class="grid grid-cols-5 gap-2">
    <button
      v-for="cell in cells"
      :key="cell.phraseId"
      type="button"
      class="aspect-square rounded-lg border p-2 text-left text-xs leading-tight transition sm:text-sm"
      :class="
        markedSet.has(cell.index)
          ? 'border-emerald-700 bg-emerald-700 text-white'
          : 'border-stone-300 bg-white hover:border-amber-600 hover:bg-amber-50'
      "
      :disabled="disabled"
      @click="emit('toggle', cell.index)"
    >
      {{ cell.text }}
    </button>
  </div>
</template>
