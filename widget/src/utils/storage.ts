import type { Message } from '../types';
import { uuid } from './uuid';

function read(area: Storage | undefined, key: string): string | null {
  try {
    return area ? area.getItem(key) : null;
  } catch {
    return null;
  }
}

function write(area: Storage | undefined, key: string, value: string): void {
  try {
    area?.setItem(key, value);
  } catch {
    // Private mode or blocked site data — degrade silently.
  }
}

function areaFor(kind: 'local' | 'session'): Storage | undefined {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return undefined;
  }
}

export function getOrCreateId(applicationId: string, name: 'userId' | 'sessionId'): string {
  const area = areaFor(name === 'userId' ? 'local' : 'session');
  const key = `athena_widget_${applicationId}_${name}`;
  const existing = read(area, key);
  if (existing) return existing;

  const created = uuid();
  write(area, key, created);
  return created;
}

export type Geometry = { left: number; top: number; width: number; height: number; maximized: boolean };

export function loadGeometry(applicationId: string): Geometry | null {
  const raw = read(areaFor('session'), `athena_widget_${applicationId}_geometry`);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Geometry) : null;
  } catch {
    return null;
  }
}

export function saveGeometry(applicationId: string, geometry: Geometry): void {
  write(areaFor('session'), `athena_widget_${applicationId}_geometry`, JSON.stringify(geometry));
}

export function loadTranscript(applicationId: string): Message[] {
  const raw = read(areaFor('session'), `athena_widget_${applicationId}_transcript`);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Message[]) : [];
  } catch {
    return [];
  }
}

export function saveTranscript(applicationId: string, messages: Message[]): void {
  write(areaFor('session'), `athena_widget_${applicationId}_transcript`, JSON.stringify(messages));
}
