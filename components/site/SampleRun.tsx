import { SAMPLE_SRC } from "@/lib/sample";
import recognition from "@/lib/sample-recognition.json";
import SampleRunButton from "./SampleRunButton";

// Captured through the real converter; see scripts/sample-preview.md.
export default function SampleRun() {
  const notes = recognition.measures.reduce((total, measure) => total + measure.notes.length, 0);

  const repeated = recognition.measures.every(({ notes }) =>
    JSON.stringify(notes) === JSON.stringify(recognition.measures[0].notes));

  return (
    <div className="sample-run ss-stack">
      <div className="ss-switcher sample-comparison">
        <figure className="ss-stack">
          <h3>Original sheet music</h3>
          <img src={SAMPLE_SRC} alt="Original sample score page with two measures of printed treble staff notation" />
          <figcaption>The same page that &ldquo;Try the sample score&rdquo; loads.</figcaption>
        </figure>
        <div className="ss-stack">
          <h3>Recognition output</h3>
          <p className="sample-status">{notes} notes in {recognition.measures.length} measures, captured before any edits.</p>
          {(repeated ? recognition.measures.slice(0, 1) : recognition.measures).map((measure) => (
            <div className="sample-measure" key={measure.number}>
              <h4 className="sample-measure__title">{repeated ? `Measures ${recognition.measures.map(m => m.number).join(" and ")}` : `Measure ${measure.number}`}</h4>
              <p className="sample-measure__notes">
                {measure.notes.map((note, index) => (
                  <span className="sample-note" key={index}>
                    {note.pitch} <small>{note.beats} {note.beats === 1 ? "beat" : "beats"}</small>
                  </span>
                ))}
              </p>
            </div>
          ))}
        </div>
      </div>
      <div className="sample-actions ss-stack">
        <SampleRunButton />
        <p className="sample-hint">Run the same page yourself to listen, correct notes by measure and download MIDI.</p>
      </div>
    </div>
  );
}
