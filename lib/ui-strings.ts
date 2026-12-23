export type UiStrings = {
  chooseFile: string;
  sampleCredit: string;
  trySample: string;
  addScore: string;
  recognize: string;
  cancel: string;
  pages: string;
  parts: string;
  clefs: string;
  beats: string;
  tempo: string;
  play: string;
  pause: string;
  auditionPart: string;
  auditionFull: string;
  download: string;
  addNote: string;
  addMeasure: string;
  pitch: string;
  start: string;
  duration: string;
  remove: string;
  pageOptions: string;
  reading: string;
  stagePrepared: string;
  stageReading: string;
  stageScore: string;
  stop: string;
  stagePrep: string;
  stageRead: string;
  stageBuild: string;
  errNoNotes: string;
  errGeneric: string;
  ctaAdd: string;
  ctaRun: string;
  dropLabel: string;
  dropHint: string;
  optionsLabel: string;
  labelPages: string;
  labelParts: string;
  labelClefs: string;
  labelBeats: string;
  fineprint: string;
  workingTitle: string;
  errorTitle: string;
  errKeepEditable: string;
  tryAgain: string;
  pageWord: string;
  ofWord: string;
  measureWord: string;
  labelAuditionPart: string;
  partWord: string;
  beatWord: string;
  beatsWord: string;
  auditionBtn: string;
  labelTempo: string;
  downloadBtn: string;
  importAsk: string;
  importYes: string;
};

export const en: UiStrings = {
  chooseFile: "Choose file",
  sampleCredit: "Two-bar study by Sheet Music to MIDI (CC0)",
  trySample: "Try the sample score",
  addScore: "Add a score to recognize",
  recognize: "Recognize score",
  cancel: "Cancel recognition",
  pages: "Pages",
  parts: "Parts",
  clefs: "Clefs",
  beats: "Duration in beats",
  tempo: "Tempo",
  play: "Play",
  auditionFull: "Audition full score",
  pause: "Pause",
  auditionPart: "Play this measure",
  download: "Download MIDI",
  addNote: "Add note",
  addMeasure: "Add measure",
  pitch: "Pitch",
  start: "Start",
  duration: "Duration",
  remove: "Remove",
  pageOptions: "Page options",
  reading: "Reading notes",
  stagePrepared: "Page prepared",
  stageReading: "Reading notes",
  stageScore: "Create score",
  stop: "Stop",
  stagePrep: "Preparing page",
  stageRead: "Reading notes and staff lines",
  stageBuild: "Building the score",
  errNoNotes: "No notes could be read from this file. Try a clearer scan or a PDF with selectable text.",
  errGeneric: "The file could not be read. Try another PDF or image.",
  ctaAdd: "Add a score to convert",
  ctaRun: "Convert to MIDI",
  dropLabel: "Drop your score here",
  dropHint: "PDF, PNG or JPEG: one page or many",
  optionsLabel: "Page options",
  labelPages: "Pages to read",
  labelParts: "Parts (staves per system)",
  labelClefs: "Clefs, comma separated",
  labelBeats: "Beats per measure",
  fineprint: "Runs in your browser: the score never leaves this tab.",
  workingTitle: "Recognizing your score",
  errorTitle: "That file did not convert",
  errKeepEditable: "Any pages that were read before the error stay editable above.",
  tryAgain: "Choose another file",
  pageWord: "Page",
  ofWord: "of",
  measureWord: "Measure",
  labelAuditionPart: "Audition part",
  partWord: "Part",
  beatWord: "beat",
  beatsWord: "beats",
  auditionBtn: "Audition full score",
  labelTempo: "Tempo (BPM)",
  downloadBtn: "Download MIDI",
  importAsk: "Did the file open in your music app?",
  importYes: "Yes, it opened",
};

export const ui = en;

export function uiStringsFor(_lang?: string): UiStrings {
  return en;
}

export const scoreOptions={
  "clef": {
    "id": "clef",
    "kind": "select",
    "label": "Clef",
    "options": [
      {
        "value": "treble",
        "label": "Treble"
      },
      {
        "value": "bass",
        "label": "Bass"
      },
      {
        "value": "piano",
        "label": "Piano: alternating"
      },
      {
        "value": "alto",
        "label": "Alto"
      }
    ]
  },
  "meter": {
    "id": "meter",
    "kind": "select",
    "label": "Time signature",
    "options": [
      {
        "value": "4/4",
        "label": "4/4"
      },
      {
        "value": "3/4",
        "label": "3/4"
      },
      {
        "value": "2/4",
        "label": "2/4"
      },
      {
        "value": "6/8",
        "label": "6/8"
      },
      {
        "value": "9/8",
        "label": "9/8"
      },
      {
        "value": "12/8",
        "label": "12/8"
      },
      {
        "value": "2/2",
        "label": "2/2"
      },
      {
        "value": "3/8",
        "label": "3/8"
      }
    ]
  },
  "sensitivity": {
    "id": "sensitivity",
    "kind": "select",
    "label": "Note detection",
    "options": [
      {
        "value": "normal",
        "label": "Normal"
      },
      {
        "value": "more",
        "label": "More notes"
      },
      {
        "value": "less",
        "label": "Fewer notes"
      }
    ]
  }
};
export const teacherResult = {title:'Turn a longer score into one MIDI file',bullets:['Combine up to 10 pages instead of converting one at a time.', 'Export 60 pages per month with Teacher.'],workaround:'Single-page MIDI downloads remain free.'};
