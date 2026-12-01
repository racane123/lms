import "server-only";
import { localStorageService } from "./local";
import type { StorageService } from "./types";

export function getStorage(): StorageService {
  switch (process.env.STORAGE_DRIVER ?? "local") {
    case "local":
      return localStorageService;
    default:
      // Future: case "s3": return s3StorageService (serve via signed URLs instead of /api/files)
      throw new Error(`Unsupported STORAGE_DRIVER "${process.env.STORAGE_DRIVER}"`);
  }
}

const URL_PREFIX = "/api/files/";
/** Recover a storage key from a stored URL; null if it isn't one of ours. */
export const keyFromUrl = (url: string): string | null =>
  url.startsWith(URL_PREFIX) ? url.slice(URL_PREFIX.length) : null;

/** Best-effort bulk delete; a missing file must never fail the request. */
export async function deleteStoredFiles(keys: (string | null | undefined)[]) {
  const storage = getStorage();
  await Promise.allSettled(keys.filter((k): k is string => Boolean(k)).map((k) => storage.delete(k)));
}
