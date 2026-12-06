/**
 * A local file as a multipart part.
 *
 * Expo's fetch (the global one since SDK 54) does not take React Native's old
 * `{ uri, name, type }` part: it throws "Unsupported FormDataPart implementation" before
 * anything is sent. It takes a part that has `name`, `type` and `bytes()`, so that is what
 * this builds, reading the file only when the request is made.
 */
import { File } from 'expo-file-system';

export interface FilePart { name: string; type: string; bytes: () => Promise<Uint8Array> }

export function filePart(uri: string, name: string, type = 'image/jpeg'): Blob {
  const part: FilePart = { name, type, bytes: () => fileBytes(uri) };
  return part as unknown as Blob;
}

/** The file's bytes, for a PUT to a signed URL. */
export async function fileBytes(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}
