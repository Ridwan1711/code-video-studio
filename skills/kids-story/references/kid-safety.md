# Kid-safety, platform and originality notes

## YouTube "made for kids" (checked 2026-12, support.google.com/youtube/answer/9632097)
Videos set as made for kids lose: comments, notifications, cards or end screens, video watermarks, channel memberships, donate
button, live chat, merchandise/ticketing, personalized advertising, save-to-playlist. Ads can still run (not personalized).
Consequences for production: no on-screen "subscribe/follow" prompts, no end-screen layout, no watermark, and nothing in the
video that relies on interaction. Set the audience in Studio (video level or channel level). Re-check the page before
publishing: policies move.

## Content checklist (what `kids_check.py` automates, plus eyes)
- No scary beats: no dark rooms with eyes, no chase, no loud sudden sounds. Sadness resolves within the same video.
- Conflict is small and fixable (a broken sand tower, a muddy hand), never harm to a person or animal.
- Role models say sorry, ask to help, wash hands, share: the behavior we want copied.
- Nothing to buy, nothing to click, no brands, no real kids' faces, no personal data.
- Health facts must be right: handwashing with soap, around 20 seconds, palms, backs of hands, between fingers (WHO/Kemenkes).
  Teach one fact per song and cite the source in the description for parents.
- Accessibility: big captions, high contrast, no flashing faster than 3 per second (the kit has none), pace under 2 words/s.

## Originality
Lyrics, melody and story are written for the video. The melody spec (`melody.json`) is the proof of authorship and lives in the
project. Do not reuse a recognizable tune even with new lyrics, and do not retell an existing story. Names like Kiki/Tuti/Dudu/Mimi
are generic; check a name is not a trademarked character before building a series on it.

## Length and pacing
Dongeng 60-120 s, sing-along 45-90 s. Under 3 years old needs repetition and slower pace (bpm 80-90, 1 idea per 10 s);
6-8 years old can take a small twist and 3-4 sentence scenes.
