import { describe, expect, it } from 'vitest'
import { countCompletedLines } from '../server/utils/bingo'
import { generateUniqueCard } from '../server/utils/card'
import { dedupePhrases } from '../server/utils/phrases'

describe('phrase validation', () => {
  it('dedupes phrases using normalized value', () => {
    const result = dedupePhrases(['  Hello  World ', 'hello world', 'Another line'])
    expect(result).toHaveLength(2)
  })
})

describe('card generation', () => {
  const phrases = Array.from({ length: 40 }, (_, i) => `phrase-${i}`)

  it('creates deterministic card for same player/room', () => {
    const cardA = generateUniqueCard(phrases, 'room1', 'player1', new Set())
    const cardB = generateUniqueCard(phrases, 'room1', 'player1', new Set())

    expect(cardA.signature).toEqual(cardB.signature)
    expect(cardA.cells).toHaveLength(25)
  })

  it('avoids collisions when signature already exists', () => {
    const first = generateUniqueCard(phrases, 'room2', 'player1', new Set())
    const second = generateUniqueCard(phrases, 'room2', 'player1', new Set([first.signature]))

    expect(second.signature).not.toEqual(first.signature)
  })
})

describe('bingo scoring', () => {
  it('counts completed lines for 5x5 board', () => {
    expect(countCompletedLines([0, 1, 2, 3, 4])).toBe(1)
    expect(countCompletedLines([0, 6, 12, 18, 24])).toBe(1)
    expect(countCompletedLines([0, 1, 2, 3, 4, 0, 5, 10, 15, 20])).toBe(2)
  })
})
