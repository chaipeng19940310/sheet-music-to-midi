export type UiStrings = {
  chooseFile: string;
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
  auditionPart: "Audition this part and measure",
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
  dropHint: "PDF, PNG or JPEG — one page or many",
  optionsLabel: "Page options",
  labelPages: "Pages to read",
  labelParts: "Parts (staves per system)",
  labelClefs: "Clefs, comma separated",
  labelBeats: "Beats per measure",
  fineprint: "Runs entirely in your browser — your score never leaves this tab. One page converts free.",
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
