---
name: heder-arikha
description: חדר עריכה (the video review room). Use it whenever you finish rendering a video for the user with any tool (ffmpeg, HyperFrames, Remotion, video-editor-pro, CapCut export, anything) and are about to show it; before starting any video edit, to read the user's brand settings (logo, colors, fonts, caption style, editing rules, spelling dictionary); and whenever the user says "חדר עריכה", "חדר העריכה", "עבור על התיקונים", "מה ביקשתי לתקן", "פתח את חדר עריכה", "הגדרות של הסרטונים", or asks to change their brand or caption style for videos.
---

# חדר עריכה

Every video you make for this user is reviewed in a local Hebrew web room. The user can also start there: upload their own video from the gallery, write what they want done with it, and send it to you. The user marks fixes for you (on a moment, a range, the whole video, or free writing), fixes caption text and records voiceover themselves, then sends everything to you in one click. You fix, send a new version, and repeat until they press "הסרטון מוכן". The room then joins your clean video, the captions and their voiceover into one final MP4.

Talk to the user in Hebrew, in short, simple sentences, no technical words. They never type commands; you run everything.

The command line (use exactly this path):

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/room.mjs" <command>
```

Below, `ROOM` means that whole prefix.

## 1. Before editing any video

Run `ROOM settings` and follow what it prints: brand colors, logo file, caption font, title font, editing pace, music, filler removal, end card, permanent rules, and the spelling dictionary. If it says setup isn't done, use sensible defaults; the room asks the user on first open.

## 2. What you deliver for every version

1. **A clean video** (MP4, H.264 + AAC preferred). **Do not burn spoken-word captions into it.** The room draws them, so the user can fix a word without a new render. Titles, callouts and graphics that are part of the design can stay in the video.
2. **A captions file** whenever the video has speech that should be captioned:

   ```json
   {"lines": [{"start": 0.06, "end": 1.0, "text": "אני מתחרה שלך."},
              {"start": 1.12, "end": 1.95, "text": "וזה טוב,", "words": [{"start": 1.12, "end": 1.5, "text": "וזה"}, {"start": 1.5, "end": 1.95, "text": "טוב,"}]}]}
   ```

   Seconds from the start of the video. 2 to 5 words per line. Word timings are optional (the "מילה מודגשת" style uses them). SRT and VTT files also work. Spell names exactly as the dictionary says.
3. **A scenes file** whenever the video has more than one part (most edits with B-roll, graphics, titles or several shots). The room shows the scenes on the timeline by name, and the user can aim a fix at a whole scene:

   ```json
   [{"start": 0, "end": 2.8, "name": "פתיחה"}, {"start": 2.8, "end": 10.4, "name": "הקטע מהפודקאסט"}, {"start": 10.4, "end": 15.8, "name": "סיום"}]
   ```

   Short Hebrew names the user would use themselves ("פתיחה", "הדגמת המוצר", "המחיר", "סיום עם לוגו"), not technical ones.
4. **An on-screen texts file** whenever the design has text in the picture (titles, prices, names, calls to action), so the user can correct the exact words:

   ```json
   [{"id": "title", "start": 0.2, "end": 2.8, "text": "תחרות זה לא מילה גסה", "box": [0.1, 0.45, 0.8, 0.09]},
    {"id": "cta", "start": 13.0, "end": 15.8, "text": "הפרק המלא בפודקאסט", "box": [0.2, 0.39, 0.6, 0.05]},
    {"id": "logo", "kind": "logo", "start": 13.0, "end": 15.8, "text": "לוגו", "box": [0.38, 0.8, 0.24, 0.1]}]
   ```

   Keep each id stable between versions for the same element. **Always add `box`**: where the element sits at its resting place, as `[left, top, width, height]` fractions of the frame (pixels work too). With it the user can drag the element to a new spot and pinch it bigger or smaller, right on the video, and you get the exact new box. List a logo, sticker or picture you placed with `"kind": "logo"` / `"image"` / `"sticker"` and a short Hebrew label as `text`: it can be moved, but it isn't offered as text to correct.

## 3. Open it in the room

```
ROOM open "<video>" --captions "<captions.json>" --scenes "<scenes.json>" --texts "<texts.json>" --title "<short Hebrew title>"
```

Leave out any file the video doesn't have.

It opens the browser and prints the project id. Tell the user in one or two sentences, for example: "הסרטון פתוח בחדר עריכה. תסמן מה לתקן ותלחץ 'שלח לקלוד', או 'הסרטון מוכן' אם הוא טוב."

Then wait for them:

```
ROOM wait <project>
```

Run it in the foreground with a 600000 ms timeout. Exit code 3 means they haven't sent yet: run it again. After about an hour of waiting (6 rounds), stop and tell them: "כשתסיים לסמן ולשלוח, תכתוב לי 'עבור על התיקונים'."

## 4. When the fixes arrive

`wait` prints every fix with its id, time, the text, and a frame image path for timed fixes. Then:

1. Look at each frame image with the Read tool, so you see exactly what they marked. An orange circle marks the spot.
2. Apply every fix in your own source project, then re-render. Never edit files inside the room's data folder.
   - A fix on a scene applies to that whole scene.
   - An on-screen text fix gives the exact new wording: use it letter for letter.
   - A fix may carry a type (shorten, replace an image, change text, move, zoom, sound, transition, colors) and files the user attached (their logo, a photo, a clip). Use their files; don't swap in something else.
   - An element the user dragged on the video comes with its old box and the exact new box. Put it there, at that size. Keep its look, timing and animation, and update its `box` in the next texts file.
   - A zoom fix (they pinched the video) gives the exact part of the picture to show. The frame image has it as an orange rectangle.
3. Keep the caption texts the user corrected by hand (they're listed). The working captions file it prints already contains their corrections; start from it.
4. Voiceover takes are mixed by the room on export. Don't bake them in. If your change moves timing before a take, say so in that fix's reply.
5. Write a replies file: one short Hebrew sentence per fix id that says concretely what you did ("הוספתי זום-אין עדין על הפנים מ-0:02.6"). If you couldn't do something, say why and ask.
6. Send the new version and wait again:

   ```
   ROOM version <project> "<new video>" --captions "<captions.json>" --scenes "<scenes.json>" --texts "<texts.json>" --replies "<replies.json>"
   ROOM wait <project>
   ```

When `wait` says the user approved, tell them the final video is in the "מוכנים" folder (it prints the path) and stop.

## 5. The room learns

After a round, if a fix looks like something the user will want every time (it repeats a fix from an earlier video, or it's a general preference like "כתוביות גדולות יותר"), suggest it as a permanent rule. At most one or two per round:

```
ROOM suggest --rule "<the rule in Hebrew>"
ROOM suggest --right "<correct spelling>" --wrong "<what was wrong>"
```

The user approves it in the room with one tap. Approved rules show up in `ROOM settings` from then on.

## 6. Other requests

| The user says | You run |
|---|---|
| "עבור על התיקונים", "מה ביקשתי לתקן", "העליתי סרטון לחדר", "שלחתי לך סרטון" | `ROOM pending`, then continue from step 4 for each project it prints. A project marked as the user's own uploaded video is a new editing job: edit it from scratch according to their requests, then deliver with `ROOM version` like any fix round. |
| "פתח את חדר עריכה" | `ROOM url` |
| "הגדרות", change logo, colors, fonts or caption style | `ROOM url --settings` and tell them it's all there |
| "מה יש בחדר?" | `ROOM status` |
| "תעדכן את חדר עריכה" | `claude plugin marketplace update heder-arikha`, then `claude plugin update heder-arikha@heder-arikha`, then `ROOM stop`. Tell them to open a new conversation to use the new version. |

## Requirements

Node 18 or newer, and `ffmpeg` and `ffprobe` on the PATH. If `ROOM open` says ffmpeg is missing, ask the user once, then install it (Windows: `winget install Gyan.FFmpeg`, Mac: `brew install ffmpeg`).

The room runs only on this computer (127.0.0.1). Videos never leave it. Everything the user sees is saved in Documents › חדר עריכה; finished videos are in its "מוכנים" folder.
