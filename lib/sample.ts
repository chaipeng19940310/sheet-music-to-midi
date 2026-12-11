/**
 * The site's own sample score page: one public file, one run. The tool's
 * "Try the sample score" button, the home page's real-sample section and the
 * event below all point at this path, so what the section shows is what the
 * tool reads.
 */

export const SAMPLE_SRC = "/sample-score.png";

/** Window event: run SAMPLE_SRC inside the tool (the tool owns the run). */
export const SAMPLE_RUN_EVENT = "smt:run-sample";

/** Ask the mounted tool to read the sample, and bring it into view. */
export function requestSampleRun(): void {
  window.dispatchEvent(new Event(SAMPLE_RUN_EVENT));
  document.getElementById("converter")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
