#!/usr/bin/env bash
# Run from the repository root after scripts/capture-sample.cjs.
set -euo pipefail
out=public/sample-preview
raw=.cache/capture
mkdir -p "$out"
font=${SAMPLE_VIDEO_FONT:-}
if [ -z "$font" ]; then
  if [ -f /c/Windows/Fonts/arial.ttf ]; then
    font=/c/Windows/Fonts/arial.ttf
  else
    font=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf
  fi
fi
cp "$font" "$raw/video-font.ttf"
# The original page remains above the genuine converter capture. The blue
# outline changes position to pair the printed measure with the editor below.
for m in 1 2 3; do
  x=20; [ "$m" != 2 ] || x=480
  label="Compare measure $m"
  capture="$raw/measure-$m.png"
  duration=3
  outline="drawbox=x=$x:y=40:w=460:h=225:color=0x245DA8:t=4,"
  if [ "$m" = 3 ]; then
    label='Listen to the recognized score'
    capture="$raw/play-%02d.png"
    duration=4
    outline=''
    input=(-framerate 4 -i "$capture")
    audio=(-i "$raw/listen.webm")
  else
    input=(-loop 1 -framerate 24 -i "$capture")
    audio=(-f lavfi -i anullsrc=r=48000:cl=mono)
  fi
  ffmpeg -loglevel error -y "${input[@]}" "${audio[@]}" -loop 1 -framerate 24 -i public/sample-score.png -filter_complex_threads 1 -filter_complex "[2:v]scale=920:230,pad=960:540:20:40:color=white,${outline}drawtext=fontfile=$raw/video-font.ttf:text='$label':fontsize=26:fontcolor=0x18355f:x=20:y=9[page];[0:v]crop=iw:390:0:0,scale=680:-2[editor];[page][editor]overlay=x=140:y=245:shortest=1,fps=24[v]" -map '[v]' -map 1:a -af apad -t "$duration" -c:v libx264 -pix_fmt yuv420p -c:a aac -ar 48000 -ac 1 "$raw/clip-$m.mp4"
done
printf "file 'clip-1.mp4'\nfile 'clip-2.mp4'\nfile 'clip-3.mp4'\n" > "$raw/concat.txt"
ffmpeg -loglevel error -y -f concat -safe 0 -i "$raw/concat.txt" -c copy -movflags +faststart "$out/comparison.mp4"
ffmpeg -loglevel error -y -i "$out/comparison.mp4" -frames:v 1 "$out/poster.webp"
