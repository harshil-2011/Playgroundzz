/**
 * Zero-repeat shuffle-bag selector.
 * Tracks seen item keys per deck inside a Room's `usedDeck` map (and optionally
 * mirrors to browser `localStorage` so future rooms/rematches also avoid repeats
 * until the entire deck has been cycled).
 */

const STORAGE_KEY = 'playground_used_decks_v1';

function readStoredDecks(): Record<string, string[]> {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function writeStoredDecks(map: Record<string, string[]>) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota issues
  }
}

export function drawUniqueItem<T>(
  deckKey: string,
  items: T[],
  getKey: (item: T) => string,
  roomUsedDeck?: Record<string, string[]>
): { item: T; usedDeck: Record<string, string[]> } {
  const deckMap: Record<string, string[]> = roomUsedDeck
    ? { ...roomUsedDeck }
    : readStoredDecks();

  const used = new Set(deckMap[deckKey] ?? []);
  const lastUsedKey =
    deckMap[deckKey] && deckMap[deckKey].length > 0
      ? deckMap[deckKey][deckMap[deckKey].length - 1]
      : null;

  let available = items.filter((item) => !used.has(getKey(item)));

  if (available.length === 0) {
    // Entire deck completed — reset cycle but forbid repeating the exact previous item
    used.clear();
    available =
      items.length > 1 && lastUsedKey
        ? items.filter((item) => getKey(item) !== lastUsedKey)
        : [...items];
  }

  const picked = available[Math.floor(Math.random() * available.length)];
  const pickedKey = getKey(picked);
  const nextUsedList =
    available.length === items.length || used.size === 0
      ? [pickedKey]
      : [...(deckMap[deckKey] ?? []), pickedKey];

  deckMap[deckKey] = nextUsedList;

  if (!roomUsedDeck) {
    writeStoredDecks(deckMap);
  }

  return { item: picked, usedDeck: deckMap };
}

export function drawUniqueBatch<T>(
  deckKey: string,
  items: T[],
  count: number,
  getKey: (item: T) => string,
  roomUsedDeck?: Record<string, string[]>
): { batch: T[]; usedDeck: Record<string, string[]> } {
  const target = Math.min(Math.max(1, count), items.length);
  const batch: T[] = [];
  let currentMap = roomUsedDeck ? { ...roomUsedDeck } : readStoredDecks();

  for (let i = 0; i < target; i++) {
    const res = drawUniqueItem(deckKey, items, getKey, currentMap);
    currentMap = res.usedDeck;
    if (!batch.some((b) => getKey(b) === getKey(res.item))) {
      batch.push(res.item);
    } else {
      // Guarantee uniqueness inside one single batch
      const fallback = items.find(
        (it) => !batch.some((b) => getKey(b) === getKey(it))
      );
      if (fallback) batch.push(fallback);
    }
  }

  if (!roomUsedDeck) {
    writeStoredDecks(currentMap);
  }

  return { batch, usedDeck: currentMap };
}

export function drawUniqueIndices(
  deckKey: string,
  length: number,
  count: number,
  roomUsedDeck?: Record<string, string[]>
): { indices: number[]; usedDeck: Record<string, string[]> } {
  const all = Array.from({ length }, (_, i) => i);
  const res = drawUniqueBatch(deckKey, all, count, (i) => String(i), roomUsedDeck);
  return { indices: res.batch, usedDeck: res.usedDeck };
}

export function mergeWithStoredDecks(
  roomUsedDeck?: Record<string, string[]>
): Record<string, string[]> {
  const stored = readStoredDecks();
  if (!roomUsedDeck) return stored;
  const merged: Record<string, string[]> = { ...stored };
  for (const [k, v] of Object.entries(roomUsedDeck)) {
    merged[k] = Array.from(new Set([...(merged[k] ?? []), ...v]));
  }
  return merged;
}

export function persistUsedDecks(usedDeck: Record<string, string[]>) {
  writeStoredDecks(usedDeck);
}
