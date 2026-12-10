export function getReservationShifts(scheduleData) {
  let data = scheduleData;

  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }

  const days = data?.days;
  const shiftCount = days && typeof days === "object"
    ? Math.max(
        0,
        ...Object.values(days).map((times) =>
          Array.isArray(times) ? times.length : 0
        )
      )
    : 0;

  return Array.from({ length: shiftCount }, (_, shiftIndex) => {
    const timeRanges = new Set(
      Object.values(days || {})
        .map((times) => times?.[shiftIndex])
        .filter((time) => time?.start && time?.end)
        .map((time) => `${time.start}–${time.end}`)
    );
    const timeLabel = [...timeRanges].join(" / ");

    return {
      shift_index: shiftIndex,
      label: `${shiftIndex + 1}.º turno${timeLabel ? ` (${timeLabel})` : ""}`,
    };
  });
}

export function normalizeSelectedReservationShiftIndexes(
  scheduleData,
  selectedIndexes
) {
  const allIndexes = getReservationShifts(scheduleData).map(
    ({ shift_index }) => shift_index
  );
  if (selectedIndexes == null) return allIndexes;
  if (!Array.isArray(selectedIndexes)) return null;

  const validIndexes = new Set(allIndexes);
  if (
    selectedIndexes.some(
      (index) => !Number.isSafeInteger(index) || !validIndexes.has(index)
    )
  ) {
    return null;
  }

  return [...new Set(selectedIndexes)];
}

export function filterSelectedReservationShiftIndexes(
  scheduleData,
  selectedIndexes
) {
  const allIndexes = getReservationShifts(scheduleData).map(
    ({ shift_index }) => shift_index
  );
  if (selectedIndexes == null) return allIndexes;
  if (!Array.isArray(selectedIndexes)) return [];

  const validIndexes = new Set(allIndexes);
  return [
    ...new Set(
      selectedIndexes.filter(
        (index) => Number.isSafeInteger(index) && validIndexes.has(index)
      )
    ),
  ];
}
