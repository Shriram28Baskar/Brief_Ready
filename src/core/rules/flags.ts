import type { ReasonCode } from '../types';

/** A reason a candidate is not plainly Confirmed. `tag` is shown in verification.layer3, e.g. 'vague:modern'. */
export interface Flag { code: ReasonCode; tag: string }

export const flag = (code: ReasonCode, tag: string): Flag => ({ code, tag });
