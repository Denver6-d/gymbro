/**
 * The only module that touches the file system and the share sheet.
 * Uses the SDK 58 object API of expo-file-system (File / Directory / Paths).
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { newId } from '@/data/ids';

export type ShareResult = 'shared' | 'unavailable';

/**
 * Write `content` to a file in the cache folder and open the system share sheet for it
 * (save to Files/Drive, send by email or chat, open in a spreadsheet…).
 */
export async function shareTextFile(fileName: string, content: string, mimeType: string, dialogTitle: string): Promise<ShareResult> {
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle, UTI: 'public.comma-separated-values-text' });
  return 'shared';
}

const avatarDir = () => new Directory(Paths.document, 'avatars');

/**
 * Copy a picked image into the app's own documents folder (the picker's copy lives in the
 * cache and may be cleaned up by the system). Returns the new file's NAME (what is stored).
 */
export async function keepProfilePhoto(pickedUri: string): Promise<string> {
  const dir = avatarDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const ext = pickedUri.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
  const name = `avatar-${newId()}.${ext}`;
  await new File(pickedUri).copy(new File(dir, name));
  return name;
}

/** Display URI for a stored photo name, resolved against the current documents folder. */
export function profilePhotoUri(fileName: string | null): string | null {
  return fileName ? new File(avatarDir(), fileName).uri : null;
}

/** Delete a stored profile photo by name; missing files are ignored. */
export function deleteProfilePhoto(fileName: string | null): void {
  if (!fileName) return;
  try {
    const f = new File(avatarDir(), fileName);
    if (f.exists) f.delete();
  } catch (err) {
    console.warn('Could not delete profile photo', err);
  }
}

/** Remove every stored profile photo (used by "delete all data"). */
export function deleteAllProfilePhotos(): void {
  try {
    const dir = avatarDir();
    if (dir.exists) dir.delete();
  } catch (err) {
    console.warn('Could not delete profile photos', err);
  }
}
