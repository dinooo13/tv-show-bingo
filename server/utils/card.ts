import { deterministicShuffle } from './random'

export interface GeneratedCard {
  cells: string[]
  signature: string
}

export function generateUniqueCard(
  phraseIds: string[],
  roomId: string,
  playerId: string,
  existingSignatures: Set<string>
): GeneratedCard {
  if (phraseIds.length < 25) {
    throw new Error('Not enough phrases to create a card')
  }

  for (let salt = 0; salt < 1_000; salt += 1) {
    const shuffled = deterministicShuffle(phraseIds, `${roomId}:${playerId}:${salt}`)
    const cells = shuffled.slice(0, 25)
    const signature = cells.join('|')

    if (!existingSignatures.has(signature)) {
      return { cells, signature }
    }
  }

  throw new Error('Unable to generate unique card')
}
