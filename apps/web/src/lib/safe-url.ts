/** Allow only same-origin relative app paths (blocks open redirects). */
export function safeAppHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (trimmed.includes("\\") || trimmed.includes("\0")) return null;
  return trimmed;
}

/** Allow https external links from trusted catalog metadata. */
export function safeExternalHref(href: string | null | undefined): string | null {
  if (!href) return null;
  try {
    const url = new URL(href.trim());
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

const DATA_MIME_ALLOW = /^(image\/(png|jpeg|gif|webp|svg\+xml)|application\/pdf)$/i;
const BASE64_RE = /^[A-Za-z0-9+/=]+$/;

/** Build a safe data: URL for script attachments (mime allowlist + base64 validation). */
export function safeDataAttachmentUrl(mimeType: string, content: string): string | null {
  if (!DATA_MIME_ALLOW.test(mimeType) || !BASE64_RE.test(content)) return null;
  return `data:${mimeType};base64,${content}`;
}
