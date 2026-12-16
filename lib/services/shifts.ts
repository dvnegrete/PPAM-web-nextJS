import { api } from '@/lib/api';

/** Turnos completos: cancelarlos o deshacer la cancelación. */

export interface ShiftCancellation {
  reasonCode: string;
  reason?: string;
}

export interface ShiftCancelResult {
  cancelled: number;
  alreadyCancelled: number;
}

export interface ShiftReactivateResult {
  reactivated: number;
  notCancelled: number;
  /** Bajas que siguen registradas en los turnos reactivados. */
  cancelledAssignments: number;
}

export function cancelShifts(
  locationId: string,
  shiftIds: string[],
  cancellation: ShiftCancellation,
): Promise<ShiftCancelResult> {
  return api<ShiftCancelResult>(`/locations/${locationId}/shifts/cancel`, {
    method: 'POST',
    body: { shiftIds, ...cancellation },
  });
}

export function reactivateShifts(
  locationId: string,
  shiftIds: string[],
): Promise<ShiftReactivateResult> {
  return api<ShiftReactivateResult>(`/locations/${locationId}/shifts/reactivate`, {
    method: 'POST',
    body: { shiftIds },
  });
}
