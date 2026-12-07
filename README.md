# Goalie

Ett litet pixelhusdjur i retrostil som växer när du klarar dina små vardagsmål.
Mobilanpassad webbapp (PWA) som går att installera på hemskärmen och fungerar offline.

## Hur spelet fungerar

- Du styr en figur i en liten trädgård. Ditt husdjur (först ett ägg) bor där.
- **Mål** (knappen MÅL nere till vänster, eller skylten): sätt små mål som "5 armhävningar", "Läs 3 sidor" eller "Ring mamma". Målen kommer tillbaka varje dag.
- Varje mål du bockar av ger **XP** och blir **mat**. Första målet kläcker ägget.
- När du stänger MÅL läggs maten i **skålen** av sig själv, och husdjuret går dit och äter. Är ni ute i en annan värld äter det direkt. Uppätna mål försvinner från dagens lista.
- **Förmågor:** varje mål laddar en förmåga för striderna (högst 3 av varje): Kropp → **Kraft** (nästa rätta svar gör en extra skada), Sinne → **Fokus** (tar bort ett fel svar), Hjärta → **Värme** (läker ett hjärta), Hem → **Sköld** (stoppar skadan från nästa fel svar). Bonusmålet laddar två. Vad du gör i verkligheten avgör alltså hur du kan slåss.
- Husdjuret blir hungrigt och mindre glatt med tiden, även när appen är stängd.
- **Utveckling:** Ägg → Bebis (första målet) → Unge (nivå 4) → vuxen form (nivå 8).
  Den vuxna formen beror på vilken kategori du klarat flest mål i:
  Kropp → Starkis, Sinne → Klokis, Hjärta → Gosis, Hem → Pysslis.

- **Dagens bonusmål:** ett nytt varje dag. Blir gyllene mat (gör husdjuret proppmätt) och ger dubbel XP.
- **Svit:** klarar du minst ett mål om dagen växer sviten. 3 dagar låser upp en keps, 7 en blomkrans, 30 en krona.
- **Dagbok:** under STATUS ser du de senaste fem veckorna, din svit och ditt rekord.
- **Repetition och träning:** frågor du svarat fel på kommer först i nästa strid tills du kan dem. Vid träningsdockan i trädgården kan du öva utan att husdjuret blir hungrigt (men utan XP).
- **Huset:** gå in genom dörren. Sängen ger husdjuret extra glädje när ni sover där på kvällen, och i bokhyllan kan du läsa på inför striderna.
- **Öknen:** följ stigen österut ur trädgården. Husdjuret följer med, och bland dynerna strövar monster (Sandslurk, Taggis, Skorpis).
- **Molnskogen:** västerut från Frostgrottan, öppnas med Frostmärket (slå Istroll). Frågor om nätverk och API:er, och bossen Ovädret.
- **Gyllene monster:** ibland dyker ett gyllene monster upp. Det glittrar och ger dubbel XP.
- **På natten** är monstren livligare, och i varje värld dyker ett extra monster upp.
- **Världskarta:** under STATUS ser du vilka världar du besökt och var bossarna finns.
- **Uppdateringar:** när en ny version publicerats visas knappen UPPDATERA! i spelet. Under STATUS ser du vilken version du har och kan söka efter uppdatering.
- **Monsterbok:** under STATUS ser du alla monster. De du inte mött än är svarta siluetter.
- **Skyltar:** vid varje utgång står en skylt. Läs den så får du veta vilken värld som ligger där, åt vilket håll, och vilket märke som krävs om vägen är blockerad.
- **Bossar och märken:** varje värld har en boss (Skorpis, Istroll, Ovädret). Första vinsten ger världens märke, som syns under STATUS.
- **Frostgrottan:** norrut från öknen, öppnas när du slagit Skorpis och fått Sandmärket. Starkare monster (Frostis, Pingla, Istroll) och frågor om databaser och cache.
- **Strider med kunskap:** tryck på ett monster för att utmana det. Varje rätt svar på en fråga om systemdesign är ett anfall (svarar du inom 8 sekunder blir det en kritisk träff med dubbel skada), varje fel svar
  ger monstret en träff. Efter varje svar får du en kort förklaring; efter ett rätt svar går striden vidare av sig själv. Vinster ger lite XP.
  Varje strid gör husdjuret hungrigare, och mat får man bara av riktiga mål.
- **Dag och natt:** husdjuret sover mellan 21 och 7 (det vaknar bara om det finns mat i skålen). På vintern snöar det.
- **Musik:** egen låt i varje värld och en snabbare låt under strider, går att stänga av under STATUS. På iPhone hörs den inte när telefonen står på ljudlöst.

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

## Påminnelser (push-notiser)

Skickas av `.github/workflows/reminders.yml` kl. 07:00 och 18:00 UTC (08 och 19 svensk vintertid, en timme senare på sommaren).
Engångsinställning:

1. Lägg till två hemligheter i repot under Settings → Secrets and variables → Actions:
   - `VAPID_PRIVATE_KEY`: den privata nyckeln som hör ihop med `VAPID_PUBLIC_KEY` i `src/push.ts`.
   - `PUSH_SUBSCRIPTION`: koden du får i appen under STATUS → Påminnelser → Slå på påminnelser.
     Flera enheter: lägg prenumerationerna i en JSON-lista.
2. Testa: Actions → Reminders → Run workflow.

På iPhone fungerar det bara när appen är tillagd på hemskärmen (iOS 16.4 eller senare).
GitHub stänger av schemalagda körningar i repon som inte har haft aktivitet på 60 dagar.
