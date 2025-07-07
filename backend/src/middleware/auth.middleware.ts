/*
 * Compatibility shim – legacy imports reference this path.
 * All logic now lives in neonAuth.middleware.ts.
 */
export { verifyNeonTokenMiddleware as authenticateTokenMiddleware } from "./neonAuth.middleware.js"; 