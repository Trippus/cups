# Kaffepause

Logikspil fra Trippus Games: find den ene kop kaffe på hver dug, i hver række og i hver kolonne. Ingen kopper rører hinanden,
og hælder man ved siden af, koster det et af tre hjerter.

| Kommando | Hvad |
|---|---|
| `npm start` | spillet på http://localhost:5185 |
| `npm run test:all` | regler og hele spillet gennem knapperne i headless Edge |
| `npm run bench` | hvor lang tid et bord tager at lave |
| `npm run icons`, `npm run shots` | ikoner og butiksbilleder |

- `js/cups.js`: regler, banebygger, løser og tip uden DOM. Hvert bord kan løses uden gæt.
- `js/cloth.js`: tegner dugene som én SVG.
- `js/app.js`, `js/audio.js`, `js/music.js`, `js/ads.js`, `css/style.css`, `index.html`: brugerfladen.
- `?bord=123&niveau=hard` lægger et bestemt bord. Numrene må aldrig give andre borde (se `golden tables`).

Idé til senere: hjerterne følger med til næste bord, og man skal gøre noget for at få et nyt (Martin, 21/12-2026).
