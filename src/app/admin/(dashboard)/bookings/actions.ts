'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { bookings } from '@/db/schema';
import { audit, requirePermission } from '@/lib/auth';
import { transition } from '@/lib/booking';
import { evaluateCancellation } from '@/lib/pricing';
import { cancellationPolicies } from '@/db/schema';

/**
 * Reservations actions.
 *
 * Status changes go through `transition()` in lib/booking.ts, which holds the
 * state machine — a confirmed booking can be cancelled, completed or marked a
 * no-show, and nothing can come back from cancelled. Enforcing that in one
 * place means this screen cannot invent a transition the rest of the system
 * would not accept.
 */

export async function setStatus(bookingId: string, to: string, note: string) {
  const user = await requirePermission(
    to === 'cancelled' ? 'bookings.cancel' : 'bookings.amend',
  );

  await transition({
    bookingId,
    to,
    actor: user.email,
    note: note || undefined,
    reason: to === 'cancelled' ? note || 'Cancelled by staff' : undefined,
  });

  await audit({
    actor: user,
    action: `booking.${to}`,
    entity: 'booking',
    entityId: bookingId,
    reason: note || null,
  });

  revalidatePath('/admin/bookings');
  redirect(`/admin/bookings/${bookingId}?changed=1`);
}

/**
 * What cancelling now would cost, under the policy the booking was sold on.
 *
 * Shown before the button is pressed, so staff quote the guest the same
 * figure the system would apply rather than guessing at the desk.
 */
export async function cancellationPreview(bookingId: string) {
  const db = await getDb();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking) return null;

  if (!booking.cancellationPolicyId) {
    return {
      summary: 'No cancellation policy is recorded against this booking. Agree the terms with the guest before cancelling.',
      penaltyMinor: 0,
      refundableMinor: booking.paidMinor,
      requiresApproval: true,
    };
  }

  const [policy] = await db
    .select()
    .from(cancellationPolicies)
    .where(eq(cancellationPolicies.id, booking.cancellationPolicyId))
    .limit(1);
  if (!policy) return null;

  return evaluateCancellation({
    policy: {
      freeCancelCutoffHours: policy.freeCancelCutoffHours,
      penaltyPercent: policy.penaltyPercent,
      nonRefundable: policy.nonRefundable,
      amendmentRequiresApproval: policy.amendmentRequiresApproval,
    },
    totalMinor: booking.totalMinor,
    paidMinor: booking.paidMinor,
    checkIn: String(booking.checkIn),
    now: new Date(),
  });
}

/** A private note on the booking, kept in its event history. */
export async function addBookingNote(bookingId: string, note: string) {
  const user = await requirePermission('bookings.view');
  if (!note.trim()) redirect(`/admin/bookings/${bookingId}`);

  const db = await getDb();
  const { bookingEvents } = await import('@/db/schema');
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking) redirect('/admin/bookings');

  await db.insert(bookingEvents).values({
    bookingId,
    fromStatus: booking.status,
    toStatus: booking.status,
    actor: user.email,
    note: note.trim(),
  });

  revalidatePath(`/admin/bookings/${bookingId}`);
  redirect(`/admin/bookings/${bookingId}`);
}
