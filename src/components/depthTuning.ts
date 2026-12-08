import { createContext, useContext } from 'react';

/**
 * How high the carried card is held, for the depth rig (`/depth-lab`).
 *
 * The same arrangement as `AnimationTuningContext`: the game never mounts a provider, so it
 * always reads `DEFAULT_DEPTH`, which is exactly what the game did before this existed. Only the
 * rig supplies other values. A test pins the defaults.
 */
export interface DepthTuning {
  /** The carried card's scale once it has opened into a row. */
  lift: number;
  /** How far the carried card leans with sideways speed, in degrees. 0 is no lean at all. */
  lean: number;
}

export const DEFAULT_DEPTH: DepthTuning = { lift: 1.05, lean: 0 };

export const DepthTuningContext = createContext<DepthTuning>(DEFAULT_DEPTH);
export const useDepthTuning = () => useContext(DepthTuningContext);

/**
 * Two optional custom properties the drop on the board reads off the carried card
 * (`settleOnBoard`). Unset, which is always the case in the game, the settle is the 130ms it has
 * always been and the shadow is not animated.
 */
export const SETTLE_MS_VAR = '--depth-settle-ms';
export const LAND_SHADOW_VAR = '--depth-land-shadow';
