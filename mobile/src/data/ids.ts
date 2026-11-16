import { randomUUID } from 'expo-crypto';

/** New globally unique record id (UUID v4), generated on device. */
export function newId(): string {
  return randomUUID();
}

/** Current time as Unix milliseconds (UTC). Used for created_at / updated_at. */
export function nowMs(): number {
  return Date.now();
}
