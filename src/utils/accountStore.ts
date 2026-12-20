import { MetroMapData } from '../types/metro';
import { MetroTheme } from '../themes/themes';

export const MAX_PROJECT_VERSIONS = 5;

/**
 * Strip official transit analytics (ridership, openedYear, etc.) and source links
 * when saving a map into a user's personal projects, since it is now the user's own map.
 */
export function stripOfficialMetadataForUserMap(map: MetroMapData): MetroMapData {
  const cleanStations: MetroMapData['stations'] = {};
  for (const [id, st] of Object.entries(map.stations)) {
    const {
      dailyRidership: _dr,
      annualRidership: _ar,
      dailyIncoming: _di,
      dailyOutgoing: _do,
      ridershipYear: _ry,
      ridershipSource: _rs,
      openedYear: _oy,
      ...rest
    } = st;
    cleanStations[id] = rest;
  }
  return {
    ...map,
    isOfficial: false,
    sourcePresetId: undefined,
    stations: cleanStations,
  };
}

export interface ProjectVersion {
  id: string;
  savedAt: string;
  note: string;
  linesCount: number;
  stationsCount: number;
  data: MetroMapData;
}

export interface UserProject {
  id: string;
  name: string;
  city: string;
  emoji?: string;
  themeId: string;
  createdAt: string;
  updatedAt: string;
  linesCount: number;
  stationsCount: number;
  currentData: MetroMapData;
  /** Latest up to 5 saved versions (newest first) */
  versions: ProjectVersion[];
}

interface StoredAccountRecord {
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface UserProfile {
  displayName: string;
  nickname: string;
}

const AUTH_KEY = 'metro-studio-auth-email-v1';
const ACCOUNTS_KEY = 'metro-studio-accounts-v1';
const RESET_TOKEN_KEY = 'metro-studio-reset-token-v1';
const projectsKeyFor = (email: string) =>
  `metro-studio-projects-v1:${email.trim().toLowerCase()}`;
const profileKeyFor = (email: string) =>
  `metro-studio-profile-v1:${email.trim().toLowerCase()}`;

export function loadUserProfile(email: string): UserProfile {
  try {
    const raw = localStorage.getItem(profileKeyFor(email));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
        nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
      };
    }
  } catch {
    // ignore
  }
  const fallback = email.split('@')[0] || 'User';
  return { displayName: fallback, nickname: fallback };
}

export function saveUserProfile(email: string, profile: UserProfile): UserProfile {
  const clean: UserProfile = {
    displayName: profile.displayName.trim(),
    nickname: profile.nickname.trim().replace(/^@+/, ''),
  };
  try {
    localStorage.setItem(profileKeyFor(email), JSON.stringify(clean));
  } catch {
    // ignore
  }
  return clean;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export async function hashPassword(password: string): Promise<string> {
  try {
    const enc = new TextEncoder().encode(`metro-studio::${password}`);
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // Fallback deterministic hash if SubtleCrypto is unavailable
    let h = 2166136261;
    for (let i = 0; i < password.length; i++) {
      h ^= password.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv-${(h >>> 0).toString(16)}`;
  }
}

function loadAccounts(): Record<string, StoredAccountRecord> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveAccounts(accounts: Record<string, StoredAccountRecord>): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

export function getSignedInEmail(): string | null {
  try {
    const v = localStorage.getItem(AUTH_KEY);
    return v && isValidEmail(v) ? v.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

export async function registerWithEmailPassword(
  email: string,
  password: string
): Promise<{ ok: true; email: string } | { ok: false; error: 'invalid_email' | 'short_password' | 'exists' }> {
  const norm = email.trim().toLowerCase();
  if (!isValidEmail(norm)) return { ok: false, error: 'invalid_email' };
  if (password.length < 4) return { ok: false, error: 'short_password' };

  const accounts = loadAccounts();
  if (accounts[norm]) return { ok: false, error: 'exists' };

  const passwordHash = await hashPassword(password);
  accounts[norm] = { email: norm, passwordHash, createdAt: new Date().toISOString() };
  saveAccounts(accounts);
  try {
    localStorage.setItem(AUTH_KEY, norm);
  } catch {
    // ignore
  }
  return { ok: true, email: norm };
}

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<{ ok: true; email: string } | { ok: false; error: 'invalid_email' | 'not_found' | 'wrong_password' }> {
  const norm = email.trim().toLowerCase();
  if (!isValidEmail(norm)) return { ok: false, error: 'invalid_email' };

  const accounts = loadAccounts();
  const rec = accounts[norm];
  if (!rec) return { ok: false, error: 'not_found' };

  const passwordHash = await hashPassword(password);
  if (rec.passwordHash !== passwordHash) return { ok: false, error: 'wrong_password' };

  try {
    localStorage.setItem(AUTH_KEY, norm);
  } catch {
    // ignore
  }
  return { ok: true, email: norm };
}

export async function resetAccountPassword(
  email: string,
  newPassword: string
): Promise<
  | { ok: true; email: string }
  | { ok: false; error: 'invalid_email' | 'short_password' | 'not_found' }
> {
  const norm = email.trim().toLowerCase();
  if (!isValidEmail(norm)) return { ok: false, error: 'invalid_email' };
  if (newPassword.length < 4) return { ok: false, error: 'short_password' };

  const accounts = loadAccounts();
  if (!accounts[norm]) return { ok: false, error: 'not_found' };

  accounts[norm] = {
    ...accounts[norm],
    passwordHash: await hashPassword(newPassword),
  };
  saveAccounts(accounts);
  try {
    localStorage.setItem(AUTH_KEY, norm);
  } catch {
    // ignore
  }
  return { ok: true, email: norm };
}

export function createPasswordResetLink(
  email: string
):
  | { ok: true; email: string; token: string; resetUrl: string }
  | { ok: false; error: 'invalid_email' | 'not_found' } {
  const norm = email.trim().toLowerCase();
  if (!isValidEmail(norm)) return { ok: false, error: 'invalid_email' };
  const accounts = loadAccounts();
  if (!accounts[norm]) return { ok: false, error: 'not_found' };

  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const record = { email: norm, token, expiresAt: Date.now() + 15 * 60 * 1000 };
  try {
    localStorage.setItem(RESET_TOKEN_KEY, JSON.stringify(record));
  } catch {
    // ignore
  }
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://khachatur.ru/metro/';
  return {
    ok: true,
    email: norm,
    token,
    resetUrl: `${baseUrl}?reset_token=${encodeURIComponent(token)}`,
  };
}

export function validatePasswordResetToken(
  token: string
): { ok: true; email: string } | { ok: false } {
  try {
    const raw = localStorage.getItem(RESET_TOKEN_KEY);
    if (!raw) return { ok: false };
    const rec = JSON.parse(raw) as { email?: string; token?: string; expiresAt?: number };
    if (!rec.token || !rec.email || rec.token !== token) return { ok: false };
    if (rec.expiresAt && Date.now() > rec.expiresAt) return { ok: false };
    return { ok: true, email: rec.email };
  } catch {
    return { ok: false };
  }
}

export async function completePasswordResetByToken(
  token: string,
  newPassword: string
): Promise<
  | { ok: true; email: string }
  | { ok: false; error: 'invalid_token' | 'short_password' }
> {
  const valid = validatePasswordResetToken(token);
  if (!valid.ok) return { ok: false, error: 'invalid_token' };
  if (newPassword.length < 4) return { ok: false, error: 'short_password' };
  const res = await resetAccountPassword(valid.email, newPassword);
  if (!res.ok) return { ok: false, error: 'invalid_token' };
  try {
    localStorage.removeItem(RESET_TOKEN_KEY);
  } catch {
    // ignore
  }
  return { ok: true, email: valid.email };
}

export function signOutAccount(): void {
  try {
    localStorage.removeItem(AUTH_KEY);
  } catch {
    // ignore
  }
}

export function loadUserProjects(email: string): UserProject[] {
  try {
    const raw = localStorage.getItem(projectsKeyFor(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserProjects(email: string, projects: UserProject[]): void {
  try {
    localStorage.setItem(projectsKeyFor(email), JSON.stringify(projects));
  } catch {
    try {
      const compact = projects.map((p) => ({
        ...p,
        versions: p.versions.slice(0, 3),
      }));
      localStorage.setItem(projectsKeyFor(email), JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
}

function cloneMap(map: MetroMapData): MetroMapData {
  return JSON.parse(JSON.stringify(map)) as MetroMapData;
}

export function upsertProjectVersion(
  email: string,
  map: MetroMapData,
  opts: { projectId?: string; name?: string; note?: string }
): { projects: UserProject[]; savedProject: UserProject } {
  const projects = loadUserProjects(email);
  const now = new Date().toISOString();
  const snapshot = cloneMap(map);
  const linesCount = snapshot.lines.length;
  const stationsCount = Object.keys(snapshot.stations).length;

  const existingIdx = opts.projectId
    ? projects.findIndex((p) => p.id === opts.projectId)
    : -1;

  if (existingIdx >= 0) {
    const existing = projects[existingIdx];
    const verNum = existing.versions.length + 1;
    const newVersion: ProjectVersion = {
      id: `ver-${Date.now()}`,
      savedAt: now,
      note: opts.note?.trim() || `v${verNum}`,
      linesCount,
      stationsCount,
      data: snapshot,
    };
    const updated: UserProject = {
      ...existing,
      name: opts.name?.trim() || existing.name,
      city: snapshot.city,
      emoji: snapshot.emoji ?? existing.emoji,
      themeId: snapshot.themeId,
      updatedAt: now,
      linesCount,
      stationsCount,
      currentData: snapshot,
      versions: [newVersion, ...existing.versions].slice(0, MAX_PROJECT_VERSIONS),
    };
    const next = [updated, ...projects.filter((_, i) => i !== existingIdx)];
    saveUserProjects(email, next);
    return { projects: next, savedProject: updated };
  }

  const projectName =
    opts.name?.trim() || `${snapshot.title || snapshot.city} (${new Date().toLocaleDateString()})`;
  const initialVersion: ProjectVersion = {
    id: `ver-${Date.now()}`,
    savedAt: now,
    note: opts.note?.trim() || 'v1',
    linesCount,
    stationsCount,
    data: snapshot,
  };
  const created: UserProject = {
    id: `proj-${Date.now()}`,
    name: projectName,
    city: snapshot.city,
    emoji: snapshot.emoji || '🚇',
    themeId: snapshot.themeId,
    createdAt: now,
    updatedAt: now,
    linesCount,
    stationsCount,
    currentData: snapshot,
    versions: [initialVersion],
  };
  const next = [created, ...projects];
  saveUserProjects(email, next);
  return { projects: next, savedProject: created };
}

export function autosaveCurrentProjectVersion(
  email: string,
  projectId: string,
  map: MetroMapData
): UserProject[] {
  const projects = loadUserProjects(email);
  const idx = projects.findIndex((p) => p.id === projectId);
  if (idx < 0) return projects;
  const now = new Date().toISOString();
  const snapshot = cloneMap(map);
  const linesCount = snapshot.lines.length;
  const stationsCount = Object.keys(snapshot.stations).length;
  const existing = projects[idx];
  const nextVersions =
    existing.versions.length > 0
      ? [
          {
            ...existing.versions[0],
            savedAt: now,
            linesCount,
            stationsCount,
            data: snapshot,
          },
          ...existing.versions.slice(1),
        ]
      : [
          {
            id: `ver-${Date.now()}`,
            savedAt: now,
            note: 'v1',
            linesCount,
            stationsCount,
            data: snapshot,
          },
        ];
  const updated: UserProject = {
    ...existing,
    city: snapshot.city,
    emoji: snapshot.emoji ?? existing.emoji,
    themeId: snapshot.themeId,
    updatedAt: now,
    linesCount,
    stationsCount,
    currentData: snapshot,
    versions: nextVersions,
  };
  const next = projects.map((p, i) => (i === idx ? updated : p));
  saveUserProjects(email, next);
  return next;
}

export function deleteUserProject(email: string, projectId: string): UserProject[] {
  const next = loadUserProjects(email).filter((p) => p.id !== projectId);
  saveUserProjects(email, next);
  return next;
}

const themesKeyFor = (email: string) =>
  `metro-studio-custom-themes-v1:${email.trim().toLowerCase()}`;

export function loadUserCustomThemes(email: string): MetroTheme[] {
  try {
    const raw = localStorage.getItem(themesKeyFor(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserCustomTheme(email: string, theme: MetroTheme): MetroTheme[] {
  const existing = loadUserCustomThemes(email);
  const idx = existing.findIndex((t) => t.id === theme.id);
  const next =
    idx >= 0 ? existing.map((t, i) => (i === idx ? theme : t)) : [theme, ...existing];
  try {
    localStorage.setItem(themesKeyFor(email), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteUserCustomTheme(email: string, themeId: string): MetroTheme[] {
  const next = loadUserCustomThemes(email).filter((t) => t.id !== themeId);
  try {
    localStorage.setItem(themesKeyFor(email), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
