interface Pending {
  mentor_id: string;
  goals: string | null;
  initiated_by?: string | null;
}

/**
 * Whether a pending mentorship is the mentor's offer, or else the mentee's
 * request. Only the other side may answer it. Rows without a recorded sender
 * are told apart by the form: only the mentor's fills in goals.
 */
export const isMentorOffer = (row: Pending) =>
  row.initiated_by ? row.initiated_by === row.mentor_id : row.goals !== null;
