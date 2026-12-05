# Nattbygge 4–5 december 2026

Carl bad om att spelet byggs vidare hela natten, en körning per timme, tills ungefär 07:00 svensk tid.
Mål: andra världar, fler monster, mer levande strider i stil med handhållna rollspel, musik som skiljer sig per värld,
och att det faktiskt är kul att spela.

## Regler för varje körning

1. `git pull` på `main`. Läs den här filen och `CLAUDE.md`.
2. Ta nästa obockade punkt (två om de är små). Gör hellre en sak klart än tre halvt.
3. Bygg, och kör `bash tests/run.sh`. Lägg till eller uppdatera ett test i `tests/` för det nya.
4. Uppdatera `README.md` och `CLAUDE.md` när regler eller filer ändras.
5. Commit, push till `main`, och kontrollera att "Deploy to GitHub Pages" går igenom.
   Misslyckas den: starta en ny körning (`gh api -X POST repos/CarlBedrot/goalie/actions/workflows/pages.yml/dispatches -f ref=main`),
   kör aldrig "rerun" (det dubblerar artefakten).
6. Bocka av punkten här och skriv en rad i loggen. Commit och push igen.

Gränser: egna namn och egen grafik, inga figurer, namn eller ljud från befintliga spel. Gamla sparfiler måste fungera
(`load()` slår ihop med `freshSave()`). Strider ska fortsätta kosta hunger, så att riktiga mål är det som driver spelet.
Inga nya hemligheter, ingen force-push.

## Plan

- [x] 1. Stridsscen i handhållen-RPG-stil: plattformar, HP-rutor med nivå, glidande intro, anfall med gnistor, blink, svimning.
- [x] 2. Musik per värld: lugn trädgård (finns), egen ökenmelodi, en snabbare stridsmusik, segerfanfar. Mjuk övergång vid byte.
- [x] 3. Övergång mellan världar: tona till svart och in igen, och en skylt med världens namn när man kommer in.
- [x] 4. Ny värld: Frostgrottan (is och snö, norrut från öknen) med tre nya monster och egna frågor om databaser och cache.
      Dela upp frågorna per värld och skriv minst 20 nya.
- [x] 5. Mer liv i striderna: namn på anfallen beroende på husdjurets form, kritisk träff (dubbel skada) om man svarar snabbt,
      skakande skärm, monstrens egna anfallsnamn, EXP-mätare som fylls efter vinst.
- [x] 6. Ny värld: Molnskogen (grönskande, västerut eller via grottan) med frågor om nätverk och API:er,
      och en bossfiende med fler liv. Ett märke per värld som man får av bossen, visas under STATUS.
- [x] 7. Monsterbok: vilka monster man sett och besegrat, med bild, under STATUS.
- [x] 8. Variation: sällsynta guldfärgade monster som ger extra, monster som dyker upp oftare på natten, fler vandringsmönster.
- [x] 9. Putsning: gånganimation för husdjuret, balansering (XP, hunger), prestanda på telefon, texter.
- [x] 11. (extra) Huset går att gå in i: ett litet rum med säng och saker, där husdjuret kan sova. Dörren i trädgården leder dit.
- [x] 12. (extra) Repetition: frågor man svarat fel på kommer tillbaka oftare. En träningsdocka i trädgården för att öva utan att det kostar hunger (och utan XP).
- [x] 13. (extra) Världskarta under STATUS som visar världarna, vilka man besökt och var bossarna finns.
- [x] 10. Morgonrapport: `MORNING_REPORT.md` med vad som byggts under natten, hur man hittar det i spelet, och kända brister.
      Ta sedan bort den schemalagda körningen "Goalie nattbygge".

## Logg

- 23:40 – Punkt 1 klar: ny stridsscen (b083b2a). Testerna flyttade till `tests/` med `tests/run.sh`.
- 23:55 – Punkt 2 klar: ökenlåt (A med Mellanösternfärg, trumma), stridslåt (144 bpm), segerfanfar, övertoning vid byte. Test: `tests/music.cjs`.
- 00:35 – Punkt 3 klar: toning till svart vid byte av värld och en träskylt med världens namn (Hemträdgården, Solsandsöknen). Test: `tests/zones.cjs`.
- 00:55 – Punkt 4 klar: Frostgrottan norr om öknen (snö, is, kristaller, snögubbe), monstren Frostis, Pingla och Istroll (nivå 10–15), egen speldosemelodi, 22 frågor om databaser och cache. Utgångarna är nu en tabell (`EXITS`) så fler världar blir enkla att koppla ihop. Test: `tests/frost.cjs`.
- 01:35 – Punkt 5 klar: anfallsnamn (husdjuret efter form, t.ex. TANKEBLIXT; monstren egna, t.ex. FROSTVRÅL), kritisk träff med dubbel skada vid svar inom 8 s med vit blixt och kraftigare skak, skakande arena vid varje träff, meddelanden som skrivs ut bokstav för bokstav, EXP-mätare som fylls efter striden. `tests/battle.cjs` kontrollerar kritiska och vanliga träffar.
- 02:40 – Punkt 6 klar: Molnskogen väster om Frostgrottan (mossa, svampar, en bäck med bro), monstren Svampis och Kvist samt bossen Ovädret (6 liv, nivå 22), egen glad låt, 20 frågor om nätverk och API:er. Varje värld har nu en boss (Skorpis, Istroll, Ovädret) som ger ett märke: Sandmärket, Frostmärket, Molnmärket, som visas under STATUS. Test: `tests/forest.cjs`.
- 03:30 – Punkt 7 klar: Monsterbok under STATUS med alla 9 monster, siluett och ??? tills man mött dem, värld, boss-markering och antal segrar (`save.dex`). Kontrolleras i `tests/forest.cjs`.
- 03:45 – Punkt 8 klar: gyllene monster (1 på 12 vid varje framträdande, aldrig bossar) med gnistor, dubbel XP och stjärnmarkering i monsterboken; ett extra nattmonster per värld (21–07) och livligare monster på natten; personligheter: nyfikna kommer närmare, blyga håller avstånd, stillsamma står mest still. Test: `tests/variety.cjs`.
- 04:35 – Punkt 9 klar: husdjuret hoppar (squash and stretch) när det går; Å, Ä och Ö ritas i full storlek med prickar/ring ovanför raden i stället för som små bokstäver; gamla texter som pratade om bär säger nu att maten kommer från målen. Balans: strider ger 4–7 XP (ett mål ger 10) och kostar 8 hunger, så målen är fortfarande det som driver spelet, lämnad som den är.
- 04:40 – Punkterna 1–9 klara med drygt två timmar kvar, så tre extrapunkter (11–13) lades till före morgonrapporten.
- 05:35 – Punkt 11 klar: dörren i trädgården leder in i huset (trägolv, matta, bokhyllor, krukväxter, säng). Sängen ger +10 glädje en gång per natt, bokhyllan visar en slumpad fråga med svar och förklaring, lamporna är tända inne på natten. Ägget får följa med in men ligger kvar i trädgården. Test: `tests/house.cjs`.
- 06:35 – Punkt 12 klar: frågor man svarat fel på hamnar på en repetitionslista och ställs först i nästa strid (`noteAnswers`, `reviewIds`); en träningsdocka i trädgården där man övar på alla ämnen utan hunger och utan XP. STATUS visar hur många frågor som väntar på repetition. Test: `tests/practice.cjs`.
- 06:40 – Punkt 13 klar: världskarta under STATUS (besökta världar, bossar, hur de hänger ihop); kontrolleras i `tests/forest.cjs`.
- 06:45 – Punkt 10 klar: `MORNING_REPORT.md` skriven, den schemalagda körningen borttagen. Nattbygget är slut.
