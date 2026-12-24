import { fileURLToPath } from "node:url";

/** Three pages with the text "Sample page N", N from 1, and no form fields. */
export const SAMPLE_PDF_PATH = fileURLToPath(new URL("../apps/host/public/sample.pdf", import.meta.url));

/** The sample locked with `LOCKED_PDF_PASSWORD`. Global setup writes it on every run; it is not committed. */
export const LOCKED_PDF_PATH = fileURLToPath(new URL("./.generated/locked.pdf", import.meta.url));
export const LOCKED_PDF_PASSWORD = "blue-tenant";
