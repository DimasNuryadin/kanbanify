import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import type { Attachment } from "@kanbanify/contracts";
import { AppError } from "../errors.js";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_PREFIXES = ["image/", "text/"];
const ALLOWED_MIME_EXACT = new Set([
  "application/pdf",
  "application/json",
  "application/zip",
  "application/x-zip-compressed",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.ms-excel",
]);

export function isAllowedMimeType(mime: string): boolean {
  const clean = mime.toLowerCase().split(";")[0]?.trim() ?? "";
  if (!clean) return false;
  if (ALLOWED_MIME_PREFIXES.some((p) => clean.startsWith(p))) return true;
  return ALLOWED_MIME_EXACT.has(clean);
}

export class AttachmentService {
  private readonly uploadDir: string;
  private readonly files = new Map<
    string,
    { path: string; mimeType: string; originalName: string }
  >();

  constructor(uploadDir?: string) {
    this.uploadDir = resolve(
      uploadDir ?? process.env.UPLOAD_DIR ?? resolve(process.cwd(), "uploads")
    );
  }

  public async saveBase64Attachment(params: {
    name: string;
    mimeType: string;
    contentBase64: string;
  }): Promise<Attachment> {
    if (!isAllowedMimeType(params.mimeType)) {
      throw new AppError(400, "VALIDATION_ERROR", `Unsupported file type: ${params.mimeType}`, {
        mime_type: params.mimeType,
      });
    }

    const base64Clean = params.contentBase64.replace(/^data:[^;]+;base64,/, "");
    const buffer = Buffer.from(base64Clean, "base64");
    if (buffer.length === 0) {
      throw new AppError(400, "VALIDATION_ERROR", "Uploaded file is empty");
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `File exceeds maximum size of ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB`
      );
    }

    await mkdir(this.uploadDir, { recursive: true });
    const safeExt = extname(params.name).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12);
    const id = randomUUID();
    const diskName = `${id}${safeExt}`;
    const targetPath = resolve(this.uploadDir, diskName);

    if (!targetPath.startsWith(this.uploadDir + sep) && targetPath !== this.uploadDir) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid file path");
    }

    await writeFile(targetPath, buffer);
    this.files.set(id, {
      path: targetPath,
      mimeType: params.mimeType,
      originalName: params.name.slice(0, 255),
    });

    const isImage = params.mimeType.toLowerCase().startsWith("image/");
    return {
      id,
      name: params.name.slice(0, 255),
      url: `/api/v1/attachments/${id}`,
      type: isImage ? "image" : "file",
      size_bytes: buffer.length,
      mime_type: params.mimeType,
      created_at: new Date().toISOString(),
    };
  }

  public async readAttachment(
    attachmentId: string
  ): Promise<{ buffer: Buffer; mimeType: string; originalName: string } | null> {
    const meta = this.files.get(attachmentId);
    if (!meta) return null;
    try {
      const buffer = await readFile(meta.path);
      return {
        buffer,
        mimeType: meta.mimeType,
        originalName: meta.originalName,
      };
    } catch {
      return null;
    }
  }

  public async deleteAttachment(attachmentId: string): Promise<void> {
    const meta = this.files.get(attachmentId);
    if (!meta) return;
    this.files.delete(attachmentId);
    await unlink(meta.path).catch(() => undefined);
  }
}
