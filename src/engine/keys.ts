export function pairKey(facilityId: string, medicineId: string): string {
  return `${facilityId}::${medicineId}`;
}
