export function parseExpirationDate(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TypeError("A data de expiração é inválida.");
  }

  const expirationDate = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(expirationDate.getTime()) ||
    expirationDate.toISOString().slice(0, 10) !== value
  ) {
    throw new TypeError("A data de expiração é inválida.");
  }

  return expirationDate;
}

export function isExpirationDateExpired(expirationDate, now = new Date()) {
  if (!expirationDate) return false;

  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);
  return expirationDate <= today;
}

export function exceedsPlanExpirationDate(expirationDate, planExpirationDate) {
  if (!expirationDate || !planExpirationDate) return false;
  return expirationDate > planExpirationDate;
}
