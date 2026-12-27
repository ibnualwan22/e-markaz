import crypto from "crypto";

const SECRET = process.env.NEXTAUTH_SECRET || "fallback_secret_for_emarkaz_2026";
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam

type UploadTokenPayload = {
  pid: string;
  uid: string;
  exp: number;
};

function sign(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", SECRET)
    .update(encodedPayload)
    .digest("base64url");
}

export function createBuktiUploadToken(pendaftaranId: string, userId: string): string {
  const payload: UploadTokenPayload = {
    pid: pendaftaranId,
    uid: userId,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifyBuktiUploadToken(
  token: string,
  expectedPendaftaranId: string,
): { userId: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, providedSig] = parts;
    const expectedSig = sign(encoded);

    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as UploadTokenPayload;

    if (!decoded || decoded.pid !== expectedPendaftaranId || !decoded.uid) {
      return null;
    }
    if (typeof decoded.exp !== "number" || Date.now() > decoded.exp) {
      return null;
    }
    return { userId: decoded.uid };
  } catch {
    return null;
  }
}
