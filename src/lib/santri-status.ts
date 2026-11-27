// Helper status keaktifan & masa durasi santri E-Markaz (client-safe)

export type SantriDurationInfo = {
  isEffectivelyActive: boolean;
  isExpired: boolean;
  sisaHari: number | null;
  masaBerlakuFormatted: string;
};

export function getSantriDurationInfo(santri: {
  isActive: boolean;
  masaBerlaku?: Date | string | null;
}): SantriDurationInfo {
  if (!santri.masaBerlaku) {
    return {
      isEffectivelyActive: Boolean(santri.isActive),
      isExpired: !santri.isActive,
      sisaHari: null,
      masaBerlakuFormatted: "-",
    };
  }

  const expiry = new Date(santri.masaBerlaku);
  if (Number.isNaN(expiry.getTime())) {
    return {
      isEffectivelyActive: Boolean(santri.isActive),
      isExpired: !santri.isActive,
      sisaHari: null,
      masaBerlakuFormatted: "-",
    };
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfExpiry = new Date(
    expiry.getFullYear(),
    expiry.getMonth(),
    expiry.getDate(),
  );
  const diffMs = startOfExpiry.getTime() - startOfToday.getTime();
  const sisaHari = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const isExpired = sisaHari < 0;

  return {
    isEffectivelyActive: Boolean(santri.isActive) && !isExpired,
    isExpired,
    sisaHari,
    masaBerlakuFormatted: expiry.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  };
}
