import { MetroMapData } from '../types/metro';
import { MetroTheme } from '../themes/themes';

const API_BASE =
  typeof window !== 'undefined' && window.location.hostname === 'khachatur.ru'
    ? '/metro/api'
    : 'https://khachatur.ru/metro/api';

export interface SharedMapRecord {
  id: string;
  createdAt: string;
  title: string;
  map: MetroMapData;
  theme?: MetroTheme | null;
}

export async function createSharedMapLink(
  map: MetroMapData,
  theme?: MetroTheme | null
): Promise<{ id: string; url: string }> {
  const res = await fetch(`${API_BASE}/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ map, theme: theme || null }),
  });
  if (!res.ok) {
    throw new Error(`Share failed (${res.status})`);
  }
  return (await res.json()) as { id: string; url: string };
}

export async function fetchSharedMap(id: string): Promise<SharedMapRecord | null> {
  const res = await fetch(`${API_BASE}/share/${encodeURIComponent(id)}`);
  if (!res.ok) return null;
  return (await res.json()) as SharedMapRecord;
}
