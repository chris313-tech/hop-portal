/** Animation timings. Tests run them fast so they don't wait. */
const TEST = import.meta.env.MODE === "test";
export const SPLASH_MS = TEST ? 1500 : 2200;
export const SIGNING_IN_MS = TEST ? 200 : 1500;
export const TOAST_MS = 2600;
