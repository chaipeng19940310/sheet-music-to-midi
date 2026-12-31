"use client";

import { requestSampleRun } from "@/lib/sample";

export default function SampleRunButton() {
  return (
    <button type="button" className="primary-btn" data-shipsite-sample="" data-testid="sample-run" onClick={requestSampleRun}>
      Run this sample in the converter
    </button>
  );
}
