# Story audio review

The 13 runtime narration tracks come from the supplied SAVEPOINT Cinematic Story Handoff. The handoff's expected subtitles, source ranges and measured durations are recorded in [story-data.json](src/story-data.json). Two clips are whole recordings and the rest are provisional cuts of the combined master. Masters remain in the owner’s handoff outside the game build.

Open **Story Mode → Review narration drafts** to play each clip alongside its expected subtitle. The browser stops the previous clip when another starts. To approve a line, check the opening and ending for clipped phonemes or neighboring words, then check the full spoken text against the subtitle. Listen to the village and rain loops and the music transitions at normal volume. Playback tests can detect missing or undecodable assets and incorrect durations. Approval of spoken text, cut boundaries and audible seams requires listening.

## Release checklist

- [ ] Approve the narration text and cut boundaries or supply corrected cuts.
- [ ] Review the music and ambience transitions at normal playback speed.
- [ ] Confirm the narration provider and applicable voice rights.
- [ ] Confirm rights and attribution requirements for each music and effects track.
- [ ] Record approved credits before any publication.

The original package inventory reports successful MP3 decoding. The names indicate a possible narration provider, but do not establish a license. Story Mode plays locally using the supplied tracks.

## Browser measurements

Edge decoded all 29 runtime MP3 files. The durations of all 13 narration clips were within 0.2 seconds of the manifest. The first and last 25 ms of every narration clip were below the audit's signal threshold. This checks edge activity and file timing. Spoken wording and clipped phonemes still require listening.

The raw village ambience and rain loops contained endpoint sample jumps of approximately 0.51 and 0.27 on a normalized signal. The player fades into an overlapping copy at the loop boundary. Audible loop and track transitions remain on the listening checklist.

## Deployment authorization

The project owner confirmed public redistribution clearance for the runtime narration, music, sound effects and supplied artwork, and approved deploying Milestone 6 through the independent GitHub Pages site. This records owner confirmation for this build. The listening checklist remains the record of editorial review.
