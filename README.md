# Goalie

Ett litet pixelhusdjur i retrostil som växer när du klarar dina små vardagsmål.
Mobilanpassad webbapp (PWA) som går att installera på hemskärmen och fungerar offline.

## Hur spelet fungerar

- Du styr en figur i en liten trädgård. Ditt husdjur (först ett ägg) bor där.
- **Mål** (knappen MÅL nere till vänster, eller skylten): sätt små mål som "5 armhävningar", "Läs 3 sidor" eller "Ring mamma". Målen kommer tillbaka varje dag.
- Varje klart mål ger **ett bär** och **XP**. Första målet kläcker ägget.
- Lägg bär i **skålen** (gå fram och tryck A), så går husdjuret dit och äter.
- Husdjuret blir hungrigt och mindre glatt med tiden, även när appen är stängd.
- **Utveckling:** Ägg → Bebis (första målet) → Unge (nivå 4) → vuxen form (nivå 8).
  Den vuxna formen beror på vilken kategori du klarat flest mål i:
  Kropp → Starkis, Sinne → Klokis, Hjärta → Gosis, Hem → Pysslis.

- **Dag och natt:** husdjuret sover mellan 21 och 7 (det vaknar bara om det finns mat i skålen). På vintern snöar det.
- **Musik:** lugn bakgrundsmusik, går att stänga av under STATUS. På iPhone hörs den inte när telefonen står på ljudlöst.

Hela skärmen är spelet. Tryck på marken för att gå dit (eller håll kvar fingret och styr),
tryck på saker eller på husdjuret för att gå fram och undersöka. Tryck var som helst för att bläddra i text.
På dator: piltangenter, Z = undersök, håll X = spring, Enter = mål, Shift = status.

## Utveckling

```bash
npm install
npm run dev       # http://localhost:5173 (även på mobilen via LAN-adressen)
npm run build     # typkontroll + bygge till dist/
npm run preview   # kör det byggda resultatet, med service worker
node scripts/make-icons.mjs   # generera om app-ikonerna
```

Lägg till `?debug` i adressen för att nå spelets tillstånd via `window.goalie` i konsolen.
