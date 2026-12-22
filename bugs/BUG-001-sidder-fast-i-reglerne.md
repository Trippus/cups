# BUG-001: Spillet sidder fast i reglerne

- **Status:** rettet (årsagen er sandsynlig, ikke bekræftet på telefonen)
- **Modtaget:** 2026-12-22, fra Martin (egen test på telefon)
- **Version / enhed:** før Kaffepause-udgaven (cups-v5), Android, OnePlus 12
- **Opgave:** ukendt

## Hvad skete der
"Jeg trykkede på Tip knappen … men der sad spillet fast så jeg ikke kunne komme videre." Senere: "tror jeg læste reglerne og sad den fast."

## Sådan genskabes den
1. Åbn "Sådan spiller du" på en lav skærm, fx 360×560.

**Forventet:** Man kan se, hvordan man kommer videre.
**Faktisk:** Knappen "Så skænker vi" lå under kanten, intet viste, at der kunne rulles, og der var ingen anden vej ud.

Fundet samtidig: lukkede telefonen selv sejrsskærmen (tilbagetasten), stod man på et færdigt bord, hvor Tip ikke virkede.

## Årsag
Reglerne var blevet længere, og eneste udgang lå nederst i den rullende tekst.

## Rettelse
- Knapperne ligger fast nederst i alle dialoger, reglerne og menuen har fået et kryds, og et tryk ved siden af lukker dem.
- Lukkes en dialog uden et valg, kommer man til forsiden. En reklame, der fejler, spærrer ikke for næste bord.
- Test: `tests/e2e/regressions.e2e.mjs` → fire tests med `BUG-001`
