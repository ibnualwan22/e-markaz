// Helper status keaktifan & masa durasi santri E-Markaz (client-safe)

export type SantriDurationInfo = {
  isEffectivelyActive: boolean;
  isExpired: boolean;
  isPrivate: boolean;
  isWaitingStart: boolean;
  sisaHari: number | null;
  masaBerlakuFormatted: string;
  tanggalMulaiFormatted: string;
};

export function getSantriDurationInfo(santri: {
  isActive: boolean;
  masaBerlaku?: Date | string | null;
  isPrivate?: boolean;
  tanggalMulai?: Date | string | null;
  periodeStatusAktif?: boolean | null;
  pendaftaranStatus?: string | null;
}): SantriDurationInfo {
  const isPrivate = Boolean(santri.isPrivate);
  const tanggalMulaiDate = santri.tanggalMulai ? new Date(santri.tanggalMulai) : null;
  const tanggalMulaiFormatted =
    tanggalMulaiDate && !Number.isNaN(tanggalMulaiDate.getTime())
      ? tanggalMulaiDate.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "-";

  // Santri non-private (reguler): status keaktifan mengikuti periode belajar yang sedang aktif,
  // bukan berdasarkan tanggal masaBerlaku.
  if (!isPrivate) {
    const isAccepted =
      santri.pendaftaranStatus !== undefined && santri.pendaftaranStatus !== null
        ? santri.pendaftaranStatus === "DITERIMA"
        : Boolean(santri.isActive);
    const isPeriodeActive =
      santri.periodeStatusAktif !== undefined && santri.periodeStatusAktif !== null
        ? Boolean(santri.periodeStatusAktif)
        : Boolean(santri.isActive);
    const active = isAccepted && isPeriodeActive;

    return {
      isEffectivelyActive: active,
      isExpired: !active,
      isPrivate: false,
      isWaitingStart: false,
      sisaHari: null,
      masaBerlakuFormatted: "-",
      tanggalMulaiFormatted: "-",
    };
  }

  if (!santri.masaBerlaku) {
    const isWaitingStart = Boolean(santri.isActive) && !santri.tanggalMulai;
    return {
      isEffectivelyActive: Boolean(santri.isActive),
      isExpired: !santri.isActive,
      isPrivate: true,
      isWaitingStart,
      sisaHari: null,
      masaBerlakuFormatted: "-",
      tanggalMulaiFormatted,
    };
  }

  const expiry = new Date(santri.masaBerlaku);
  if (Number.isNaN(expiry.getTime())) {
    return {
      isEffectivelyActive: Boolean(santri.isActive),
      isExpired: !santri.isActive,
      isPrivate: true,
      isWaitingStart: false,
      sisaHari: null,
      masaBerlakuFormatted: "-",
      tanggalMulaiFormatted,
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
    isPrivate: true,
    isWaitingStart: false,
    sisaHari,
    masaBerlakuFormatted: expiry.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    tanggalMulaiFormatted,
  };
}
