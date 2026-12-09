# Indonesian voice: scripts that sound like a person

Scope: every `narration`, `lines[].text`, `publish.title` and `publish.caption` we write. The linter
(`scripts/slop_check.py`) enforces the mechanical half of this page. The rest is judgement, so an agent
rewrites by hand and then re-runs the linter.

The test is one sentence: **would a friend say this out loud at a warung?** If it only reads well,
it is an article, not a script.

---

## 1. Banned and overused phrases

The linter ships these as regexes (`ID_PHRASES`, `ID_HOOK_PATTERNS`, `ID_CRUTCHES`). Hits cost points; the
fix column says what to do instead of just deleting.

| Family | Examples | Instead |
| :--- | :--- | :--- |
| Essay openers | "Di era digital ini", "Di zaman modern", "Seiring berkembangnya teknologi", "Dalam dunia yang serba cepat" | Start with a thing that happened: "Selasa kemarin HP gue mati di kereta." |
| Announcer openers | "Mari kita selami", "Yuk kita kupas tuntas", "Mari kita lihat", "Sebelum kita mulai", "Tanpa basa-basi lagi", "Halo guys, selamat datang" | Just do the thing. The viewer sees what the video is about. |
| Table of contents | "Hari ini kita akan bahas...", "Di video kali ini kita akan..." | Show the first step, name it when it appears. |
| Hook crutches | "Tahukah kamu", "Pernah nggak kepikiran", "Bayangkan...", "Siapa sangka", "Ternyata..." as the first words | Open on the strange fact itself, with a number or an object: "Kulkas lo gak bikin dingin." |
| Abstract importance | "sangat penting untuk", "menjadi kunci", "kunci utama", "memegang peranan penting", "hal yang krusial" | Prove it: what breaks if you skip it, in rupiah or seconds. |
| Brochure words | revolusioner, holistik, komprehensif, inovatif, optimal, "solusi terbaik", "efektif dan efisien", "secara signifikan", ekosistem, sinergi | The plain word: bagus, lengkap, baru, murah, cepat. Or a number. |
| Hype without proof | "luar biasa", "menakjubkan", "mind-blowing", "kamu pasti nggak nyangka", "jawabannya akan mengejutkan" | Show the surprise. Never announce it. |
| "Not just X but Y" | "bukan hanya X tetapi juga Y", "lebih dari sekadar" | Say what it is. Use the contrast pattern at most once per video. |
| English calques | "di akhir hari" (at the end of the day), "membawa ke level berikutnya", "berpikir di luar kotak", "membuat perbedaan", "memainkan peran penting", "kamu tidak sendirian", "mengambil napas dalam-dalam", "pastikan untuk..." | The Indonesian idiom: "ujung-ujungnya", "naik kelas", "mikir lain", "ngaruh", "tenang, bukan lo doang", "pastiin...". |
| Written register read aloud | apabila, adapun, terdapat, oleh karena itu, namun demikian, "kamu dapat", "merupakan sebuah", tersebut, "hal ini" | kalau, ada, makanya, tapi, "kamu bisa", "itu", the noun again. |
| Formal wrap-ups | "Kesimpulannya", "Pada akhirnya", "Intinya adalah" | End on one image, number or a question. |
| Generic outros | "Semoga bermanfaat", "Terima kasih telah menonton", "Jangan lupa like, share, subscribe", "Tonton sampai habis", "Stay tuned" | A specific question about this episode, or the series teaser. (The series sign-off "Follow biar gak ketinggalan" is required by the bible. Keep it, but never stack it with like/share/subscribe.) |
| LLM punctuation | em dash, "A, B, dan C" in every sentence, "!!", "?!", emoji inside spoken text | Comma, full stop or "..."; two items or four; one "!". |

Crutch words (fine once, a tic as a rhythm): *ternyata, rahasia(nya), sangat, sebenarnya, sehingga, bayangin,
hal ini*. The linter flags them past about one per 100 words.

English-language series (Farmer Wawan): same ideas, English list in `EN_PHRASES` (delve, "let's dive in",
"in today's fast-paced world", "unlock the secrets", "it's important to note", "not just X but Y").
The signature sign-off "Stay curious, keep growing!" is the series' own, not slop.

---

## 2. Rhythm rules

1. **Vary sentence length on purpose.** In every scene: at least one punch of 1-4 words, and somewhere a longer
   sentence of 15+ words that runs on with commas the way people do when they get excited.
   Target spread (CV of sentence length) 0.5 or more. Seven sentences of 8 words is a metronome.
2. **Do not start three sentences in a row with the same word.** Especially "Jadi", "Nah", "Kulkas", "Kita".
3. **No "A, B, dan C" in every sentence.** Rule of three is a tool, not a default. Use two, or four with a funny
   last one, or one concrete thing. `Pertama/Kedua/Ketiga` ladders are fine for a recipe, but let one step
   arrive as a question or a surprise instead.
4. **Concrete over abstract.** Replace the category with the item, the adjective with a number, the claim with a
   scene. "Makanan dingin" becomes "tempe sisa semalem". "Banyak uang" becomes "Rp350.000, cash".
5. **One idea per breath.** If a sentence needs two "yang", split it. Spoken sentences hold one new thing.
6. **Say the number the way you say it.** "tiga ratus ribu", "empat belas koma satu juta" (TTS reads
   numerals unreliably; the bibles already do this).
7. **Reactions are words.** "Gila.", "Lah.", "Hah?", "Serius?" Place them after a reveal, not as decoration everywhere.
8. **Questions the viewer would really ask**, not rhetorical quiz questions every other line.
9. **Break a rule once on purpose.** A fragment. A sentence that starts with "Tapi". A trailing "...". Perfect grammar is a tell.
10. **No sentence exists to introduce the next sentence.** Delete "Perhatikan baik-baik" and "Ini yang menarik".

---

## 3. Register per series

Read your series bible first (ours live in a private `factory/` folder); the voice below is distilled from ours and from
the finished episodes.

| Series | Voice | Do | Avoid |
| :--- | :--- | :--- | :--- |
| **Budi Si Stickman** (`series-budi.md`) | Budi, first person, Jakarta slang: gue/lo/bro, "anjir" at most. Motivational comedy, never preachy. Hook in 2 seconds about his saldo. Money is small and exact. | Exact rupiah ("Rp300.000, bukan tiga juta"), self-deprecating asides, short lines for side characters (one sentence, under ~90 chars), disclaimer line in his own words. | Motivational-poster lines ("kunci sukses adalah konsisten"), formal "Anda", stacked hype, any lesson stated as a lesson. Let the saldo carry the moral. |
| **Fakta atau Mitos** (`series-fakta-mitos.md`) S1 | One fast host, myth-busting explainer, ~70-76 s. Warm "kamu". | Verdict early ("seratus persen MITOS"), one vivid analogy, the origin of the myth. | "Tahukah kamu", "Para ilmuwan menyatakan bahwa", lists of three benefits in every scene. |
| **Fakta atau Mitos** S2 | Raka x Doni tongkrongan banter, gue/lo/bro. Doni gets it wrong confidently, Raka roasts him with a concrete image. Deadpan silences. | Interruptions, mishearings, a callback to the cold open, `pauseBefore` 0.70-1.00 before the punchline. | Both characters speaking in the same tidy explainer voice. If you can swap the speaker labels, rewrite. |
| **Mesin** (mechanism-explainer) | One curious narrator, aku/kita, spoken explainer. "Kita pelanin, terus kita bongkar." One question per chapter, then the answer as a physical chain of cause and effect. | Verbs of motion ("nyedot", "didorong", "mentok"), real numbers (3.000 kali per menit), the moment of the click. | Textbook nominalisation ("terjadinya pemusatan gaya"), every chapter ending in the same rhythm, "Hal ini menyebabkan". |
| **Code to Video** | Tutor to a peer, aku/kita/kamu, relaxed Indonesian tech talk. English terms stay English (scaffold, render, storyboard) but sit in an Indonesian sentence. | Show the failure first, then the fix. Honest verdicts ("Pintar? Iya. Tapi..."). | Consultant voice ("mengoptimalkan alur kerja"), "seamless", unexplained jargon pile-ups. |
| **Farmer Wawan** (`series-wawan.md`) | English CEFR A2-B1 for kids. Warm, wonder-first, simple words. | One new science word per episode, hedge contested claims ("some scientists think"). | Adult marketing English, idioms kids cannot parse, "Did you know" as the hook. |

Captions and titles use the same voice as the video, written for a thumb scrolling: one concrete hook line
(under 90 characters for TikTok), then 1-2 sentences of story. No clickbait formulas
("wajib tahu!!!", "bikin kamu kaget"). Three emoji in the series sign-off block is the standard; more reads as spam.

---

## 4. Rewrite procedure (an agent follows this)

1. **Lint first.** `python3 .agents/skills/anti-slop/scripts/slop_check.py projects/<slug>`. Note the score and findings.
2. **Read the whole script aloud once** (silently, but as speech). Mark every sentence you would not say to a friend.
3. **Find the one good thing.** What is the single most surprising concrete fact or image in this scene? It leads. Everything that only introduces it goes.
4. **Kill announcers and wrap-ups.** Delete sentences that say what the next sentence will say, or what the last one said.
5. **Swap abstractions for items.** Each "hal penting / solusi / proses / peran" gets a named object, a number or an action verb.
6. **Fix the register.** Written words to spoken words (table above). Keep the series pronouns (gue/lo, aku/kamu).
7. **Re-cut the rhythm.** Merge two short flat sentences into one with a comma and a "terus"; split any sentence with two "yang"; insert one punch of 1-4 words after the reveal.
8. **Place the pauses.** Add `...` before the punchline, move a deadpan reaction to its own `lines[]` entry with `pauseBefore` (see `voice-delivery.md`). Same speaker stays in one `text` (anti-clipping rule).
9. **Keep the facts.** Numbers, names, sources and the series sign-offs (disclaimer, teaser, "follow biar gak ketinggalan", "Stay curious, keep growing!") must survive. Never rewrite science claims for style; if unsure, hedge.
10. **Re-lint and compare.** The score should drop, and no new banned phrase should appear. Then re-run `check_beats.mjs`: beat `on` phrases must still exist in the new narration. Update them if you changed the words.
11. **Do not edit finished episodes** just to polish them. This procedure is for new scripts and drafts.

Stop rewriting when the linter is under the series threshold (45 default) **and** you would say it yourself. A score of 0 on stiff text is still stiff; the linter is a floor, not the finish line.

---

## 5. Before / after (real narrations from `projects/`)

Quoted as written in the repo. The "after" lines are proposals (the originals are published; do not edit them).

### 5.1 Calque + announcer (code2video-ep12-full-agen-ai, scene on the first review point)

Before:
> Pintar? Iya. Tapi dia mengubah naskah tanpa bertanya. Kalimatnya bagus, tapi bayangkan kalau ini konten klien. Inilah titik pertama di mana manusia harus mereview.

What is wrong: "Inilah titik pertama di mana..." is a translated "This is the first point where"; "bayangkan kalau" and "harus mereview" are written register; four sentences of nearly the same length.

After:
> Pintar, iya. Tapi dia ngubah naskah tanpa nanya. Bagus buat video demo. Buat konten klien? Di sini manusia wajib turun tangan.

### 5.2 Metronome and textbook voice (mesin-ep18-hekter, scene 2)

Before:
> Tangan menekan lengan. Lengan itu tuas. Gerakannya pendek, tapi gayanya terpusat di satu kawat. Ujungnya mendorong pelat pendorong lurus ke bawah. Di bawah pelat, satu kawat sudah nunggu di ujung rel.

What is wrong: six sentences of 4-10 words (CV 0.39), "gayanya terpusat" is a physics-class phrase, no reaction.

After:
> Lo nekan lengan hekter, dan lengan itu tuas: geraknya cuma sejengkal, tapi semua tenaganya ngumpul di ujung yang nempel ke satu kawat, terus pelat pendorong turun lurus nyodok kawat paling depan. Cuma satu. Sisanya antri di rel.

### 5.3 Filler transition + abstract explanation (fakta-mitos-ep9-kopi-sore-susah-tidur, scene 3)

Before:
> Cara kerjanya unik banget. Otak kita punya reseptor adenosin yang kasih sinyal ngantuk. Nah, kafein nyelip masuk ngeblokir reseptor ini, jadi otak ketipu dan ngerasa masih segar terus!

What is wrong: "Cara kerjanya unik banget" announces instead of explains; "reseptor ini" is the vague "hal ini" habit; stacked "yang", one long flat sweep with "!".

After:
> Otak lo punya reseptor adenosin. Tugasnya satu: bisikin "udah ngantuk nih". Kafein duluan duduk di kursi itu. Adenosin datang, kursinya penuh, pesannya gak sampai. Otak lo ngerasa masih jam dua siang.

### 5.4 Caption slop (fakta-mitos-ep9 `publish.caption`, first lines)

Before:
> Ngopi jam 4 sore tapi jam 12 malam mata masih melek? Ternyata kafein punya waktu paruh 5-6 jam dan memblokir reseptor kantuk di otak! Simak aturan aman ngopi biar tidur tetap nyenyak.

What is wrong: "Ternyata" as lure, "Simak" as retention begging, three facts crammed in one hook line (over 90 characters).

After:
> Ngopi jam 4 sore, jam 10 malam kafeinnya baru separuh habis.
>
> Makanya mata lo masih melek jam 12. Aturan aman ngopinya di video.

### 5.5 Generic outro stacked on a lesson (fakta-mitos-ep3-air-es-lemak, `publish.caption`)

Before:
> Abis makan bakso atau gorengan langsung disiram air es, beneran bikin lemak membeku di perut? Yuk cek fakta tubuh 37 derajat Celcius! Tonton sampai habis!

What is wrong: "Yuk cek fakta" and "Tonton sampai habis!" are retention bait, not information.

After:
> Habis bakso langsung air es: lemaknya beku di perut? Perut lo 37 derajat, es-nya nyerah dalam hitungan detik. Yang bikin buncit itu gulanya, bukan dinginnya.

### 5.6 Ordinal ladder with identical rhythm (mesin-ep5-mesin-cuci, scenes 2-3)

Before:
> Pertama, siapa yang nyuci? Di tabung kiri, piringan bawahnya muter bolak-balik... / Kedua, siapa yang muterin? Motor di bawah narik sabuk...

What is wrong: nothing breaks a rule alone, but each chapter opens `Ordinal, siapa yang X?` and closes on a medium declarative. By chapter four it is a template.

After (keep the ladder, change the third step to a surprise):
> Pertama, siapa yang nyuci? Piringan di tabung kiri. Kedua, siapa yang muterin? Motor di bawah, lewat sabuk. Ketiga... gak ada. Tabung kanan gak punya motor sendiri. Dia dapet muter dari sabuk yang sama, cuma pulinya lebih kecil, jadi jauh lebih kencang.

---

## 6. Quick self-check before TTS

- [ ] Hook names a concrete thing, number or conflict in the first sentence (under ~18 words).
- [ ] No banned family left (run the linter, `--all` shows each hit).
- [ ] At least one 1-4 word line and one 15+ word run-on per scene that has 4+ sentences.
- [ ] No 3-in-a-row same opener; no "A, B, dan C" in more than a quarter of the sentences.
- [ ] "!" only on real peaks, no emoji or em dash in spoken text.
- [ ] Series voice kept (pronouns, slang level, sign-off, disclaimer).
- [ ] Facts, numbers and `beats[].on` phrases still match the final wording.
