export function normalizePhrase(input: string): string {
  return input.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function dedupePhrases(phrases: string[]) {
  const normalized = new Set<string>()
  const clean: Array<{ text: string; normalized: string }> = []

  for (const phrase of phrases) {
    const text = phrase.trim()
    if (!text) {
      continue
    }

    const normalizedText = normalizePhrase(text)
    if (normalized.has(normalizedText)) {
      continue
    }

    normalized.add(normalizedText)
    clean.push({ text, normalized: normalizedText })
  }

  return clean
}
