/**
 * @datarango/proctoring — learner-side proctoring UI and browser device controls.
 *
 * This package currently provides local preflight and session monitoring.
 * Browser media APIs are only requested after learner interaction; server
 * transport and persistence are intentionally left for a later integration.
 */
export * from "./types";
export * from "./hooks";
export * from "./components/proctoring-learner-flow";
export * from "./components/shared";
export * from "./components/motion";
export * from "./providers";
