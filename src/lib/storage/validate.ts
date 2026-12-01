import { AppError } from "../errors";

const starts = (b: Buffer, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);
const isText = (b: Buffer) => !b.subarray(0, 8192).includes(0);
const zipLike = (b: Buffer) => starts(b, [0x50, 0x4b, 0x03, 0x04]);

const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  png: (b) => starts(b, [0x89, 0x50, 0x4e, 0x47]),
  jpg: (b) => starts(b, [0xff, 0xd8, 0xff]),
  jpeg: (b) => starts(b, [0xff, 0xd8, 0xff]),
  gif: (b) => starts(b, [0x47, 0x49, 0x46, 0x38]),
  webp: (b) => starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8),
  pdf: (b) => starts(b, [0x25, 0x50, 0x44, 0x46]),
  zip: zipLike, docx: zipLike, pptx: zipLike, xlsx: zipLike,
  txt: isText, md: isText, java: isText, py: isText, csv: isText,
};

/** Served content types. Text is always text/plain; there is deliberately no SVG or HTML. */
export const MIME: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  pdf: "application/pdf", zip: "application/zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8", java: "text/plain; charset=utf-8",
  py: "text/plain; charset=utf-8", csv: "text/plain; charset=utf-8",
};

export const IMAGE_EXTS = ["png", "jpg", "jpeg", "gif", "webp"];
export const MATERIAL_EXTS = Object.keys(MIME);
export const LIMITS = { image: 2 * 1024 * 1024, material: 20 * 1024 * 1024 } as const;

export const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");
export const checkSignature = (ext: string, b: Buffer) => SIGNATURES[ext]?.(b) ?? false;

export async function readUpload(file: unknown, kind: "image" | "material") {
  if (!(file instanceof File) || file.size === 0) throw new AppError("Choose a file to upload.");
  if (file.size > LIMITS[kind]) throw new AppError(`File is too large (max ${LIMITS[kind] / (1024 * 1024)} MB).`);

  const ext = extOf(file.name);
  const allowed = kind === "image" ? IMAGE_EXTS : MATERIAL_EXTS;
  if (!allowed.includes(ext)) throw new AppError(`Unsupported file type. Allowed: ${allowed.join(", ")}.`);

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!checkSignature(ext, buffer)) throw new AppError("The file's contents don't match its extension.");

  return { buffer, ext, mime: MIME[ext], originalName: file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) };
}
