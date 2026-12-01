# Still 1.2.0

Added **46 Spanish recordings across 20 voices**, including 19 speakers new to Still. The catalog now contains 194 clips across 64 speakers. The Spanish shelf includes 30 direct audio streams and 16 YouTube videos, with all ten practice types represented.

## Recordings and sources

| Voices (new recordings) | Publishers |
| --- | --- |
| Gonzalo Brito (6), Guillermo Myro (4) | [Cultivar la Mente](https://cultivarlamente.com/meditaciones-guiadas/) · [Experiencing Mindfulness](https://ismindfulness.com/audios/) |
| Enrique Martínez Lozano (5), Dharmakirti Zuazquita (2) | [Martínez Lozano’s audio library](https://www.enriquemartinezlozano.com/audios-nuevos/) · [respiraVida Breathworks](https://respiravida.info/tres-ma/) |
| Andrea Castillo (4), David Lorey (3) | [AudioDharma, Castillo](https://www.audiodharma.org/talks/25867) · [AudioDharma, Lorey](https://www.audiodharma.org/talks/25852) |
| Zayda Vallejo (3), Mariana Ampudia (1) | [UC San Diego Center for Mindfulness](https://cih.ucsd.edu/mindfulness/guided-audio) |
| Jorge Luis Borges (2) | [Library of Congress, 1958 poetry reading](https://www.loc.gov/item/2015563151/) · [Archivo Prisma, 1984 interview](https://www.archivorta.com.ar/asset/jorge-luis-borges-habla-sobre-la-literatura-el-cine-y-el-tango-00-00-1984/) |
| Pablo d’Ors (3), Mónica Cavallé (2) | [BBVA Aprendemos Juntos](https://podcast.ausha.co/bbva-aprendemos-juntos/pablo-d-ors-la-meditacion-es-un-camino-radical-para-el-autoconocimiento) · [Ecocentro](https://www.youtube.com/watch?v=G6OewbRrKX8) · [Televisión Consciente](https://www.youtube.com/watch?v=LY-psiE2oDo) |
| Darío Sztajnszrajber (1), Claudio Naranjo (2) | [TEDx](https://www.youtube.com/watch?v=5pMuisIc08k) · [Fundación Claudio Naranjo](https://www.youtube.com/watch?v=wWIvw_crpw8) |
| Vicente Simón (1), Javier García Campayo (1) | [Simón’s audio library](https://mindfulnessvicentesimon.com/audios) · [Sobre La Cuerda](https://www.youtube.com/watch?v=Gr6mDbBd7m0) |
| Gerardo Abboud (1), Ramiro Calle (1) | [Editorial Sukha](https://www.youtube.com/watch?v=nd7PFBIvlfk) · [Encuentros Eleusinos](https://www.youtube.com/watch?v=4sINegLwG_Y) |
| Miriam / Omnyrium (1), Xuan Lan (2), Yolanda Calvo (1) | [Omnyrium](https://www.youtube.com/watch?v=t-jEQFkFM5g) · [Xuan Lan Yoga](https://www.youtube.com/watch?v=RyXajBIugZI) · [Yolanda Calvo](https://www.youtube.com/watch?v=3qqomlkRUeo) |

Each new entry carries its recording URL and publisher. Durations come from ffprobe or the YouTube player. All 46 use the full published recording. Candidate videos that selected an English auto-dub during verification were excluded. Borges’s two existing English recordings retain their spoken-language tags.

| Spanish matches | ~3m | 5m | 10m | 15m | 20m | 30m+ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All | 1 | 7 | 9 | 6 | 4 | 19 |
| Direct audio | 1 | 4 | 5 | 4 | 4 | 12 |

## Language controls

Practice → Settings → Languages sets Sit suggestions to English, Español or Both. Existing installations start in English. Library opens on Any language, offers an **En español** collection, searches language names, and can sort either language first. Personal clips inherit the single-language preference and default to English under Both. Backups preserve the preference and clip language. Two catalog rebuilds produced identical bytes.

## Review fixes

- A seek near the end could inflate logged time. Both players now count elapsed playback, preserving the existing one-minute minimum. Lock-screen position and seeking use excerpt-relative seconds. Personal clips with only a start time keep their measured duration. `js/player.js:47`, `js/player.js:197`, `js/player.js:248`.
- A late player event could silence the timer’s ambient sound. Audio ownership is explicit. A slow YouTube iframe now shows its poster and offers retry on timeout. `js/player.js:67`, `js/player.js:490`, `js/app.js:1237`.
- Pausing during settle-in displayed the sit length. Suspending during settle-in postponed the sit. The timer now retains the correct clock and deadline. Quick-start also preserves an ongoing sit. `js/app.js:709`, `js/app.js:865`, `js/app.js:1741`.
- Video, timer and breath pacing share a wake lock. An idle tab activating an update no longer reloads another tab’s active sit or open form. `js/app.js:142`, `js/app.js:319`, `js/app.js:2213`.
- Dialogs manage focus and background interaction. Settings keeps the selected control focused. Breath cues support reduced motion and screen readers. Secondary text and filter focus are clearer in both themes. `js/app.js:168`, `js/app.js:1154`, `js/app.js:1368`, `styles.css:16`, `styles.css:101`, `styles.css:270`.
- Saving a Library favorite updates its button in place. Most chips update only the results. Sit’s “See all” carries the duration, practice, source and language into Library. `js/app.js:528`, `js/app.js:1661`, `js/app.js:1758`, `js/store.js:516`.

## Verification

