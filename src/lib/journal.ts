// Journal types shared by server and UI (no server imports here).

export const ENGAGEMENT_STATUSES = ['planned', 'in_progress', 'completed', 'dropped'] as const;
export type EngagementStatus = (typeof ENGAGEMENT_STATUSES)[number];

/** Statuses that end an engagement; only these may carry `finished_on`. */
export const FINISHED_STATUSES = ['completed', 'dropped'] as const satisfies EngagementStatus[];

export const VISIBILITIES = ['private', 'household'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const ENTRY_KINDS = ['liked', 'disliked', 'thought', 'quote', 'note'] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export const RATING_MIN = 1;
export const RATING_MAX = 10;
export const ENTRY_BODY_MAX = 20_000;
