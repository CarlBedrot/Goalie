# God morgon! Det här byggdes under natten

Spelet: https://carlbedrot.github.io/Goalie/ (ladda om sidan, eller stäng och öppna appen från hemskärmen, för att få den nya versionen).

Tolv körningar mellan 23:20 och 06:40. Allt är testat i en mobilstor webbläsare (10 automatiska tester i `tests/`; rättat 6 december, det stod 11), pushat till `main` och publicerat.

## Nytt i spelet

**Fyra världar plus huset**
- **Solsandsöknen** (österut från trädgården): fanns sedan tidigare, nu med egen musik och fler monster.
- **Frostgrottan** (norrut från öknen): snö, is, kristaller, en snögubbe. Frågor om databaser och cache.
- **Molnskogen** (västerut från grottan): mossa, svampar, en bäck med bro. Frågor om nätverk och API:er.
- **Ditt hus** (dörren i trädgården): säng (sov där på kvällen för extra glädje) och en bokhylla där du kan läsa på frågorna.
- Skärmen tonar till svart när du byter värld, och en skylt visar namnet.

**Striderna**
- Ny stridsscen i stil med de gamla handhållna rollspelen: plattformar, HP-rutor med nivå, monster som glider in, anfall med gnistor, blink och svimning.
- Anfallen har namn (husdjurets beror på formen, t.ex. TANKEBLIXT), meddelanden skrivs ut bokstav för bokstav, och en EXP-mätare fylls efter vinsten.
- **Kritisk träff:** svarar du rätt inom 8 sekunder blir skadan dubbel, med vit blixt och skakande skärm.
- **78 frågor** totalt i tre ämnen, med en förklaring efter varje svar.
- **Repetition:** frågor du svarat fel på kommer först nästa gång tills du kan dem.
- **Träningsdocka** i trädgården: öva på alla ämnen utan att husdjuret blir hungrigt (men utan XP).

**Monster**
- 9 egna monster: Sandslurk, Taggis, Skorpis, Frostis, Pingla, Istroll, Svampis, Kvist och Ovädret.
- **En boss per värld** (Skorpis, Istroll, Ovädret). Första vinsten ger världens märke.
- **Gyllene monster** (1 på 12): glittrar och ger dubbel XP.
- På natten (21–07) dyker ett extra monster upp i varje värld, och alla rör sig mer.
- Monstren har personlighet: vissa kommer nyfiket närmare, andra är blyga eller står mest still.

**Musik**: egen låt i varje värld (lugn trädgård, ökenmelodi med handtrumma, speldosa i grottan, glad skogslåt), en snabb stridslåt och en segerfanfar.

**Under STATUS**: märken, kunskapspoäng och antal frågor att repetera, världskarta, monsterbok (siluetter tills du mött monstret), dagbok och hattar.

**Småfix**: husdjuret hoppar när det går, Å/Ä/Ö ser ut som riktiga versaler i pixeltypsnittet, gamla texter om "bär" är uppdaterade, och publiceringen försöker igen automatiskt om GitHub krånglar.

## Det viktiga är oförändrat

Strider kostar hunger, och ett hungrigt husdjur vägrar slåss. Mat får man bara genom att klara riktiga mål. En strid ger 4–7 XP och ett mål 10, så målen driver fortfarande spelet.

*Rättelse 6 december:* jämförelsen ovan var missvisande. Maten från ett mål räckte till ungefär fyra strider, så ett mål var i praktiken värt 2,5–4 gånger sin egen XP. Nu kostar en strid 15 hunger och ger rätta svar + 2 XP, så striderna som ett mål betalar för ger ungefär lika mycket som målet självt.

## Kända brister

- Ljudet kunde jag bara testa genom att kontrollera att noterna spelas, inte genom att lyssna. Säg till om något låter fel.
- Långa ord i frågor kan brytas mitt i ordet i den pixliga textrutan (inte i stridsrutan).
- Påminnelserna (push) kräver fortfarande att du lägger in de två hemligheterna i GitHub, se README.
- All grafik är fortfarande platshållare. När dina figurer är klara kan de bytas in.

## Detaljer

Planen och en logg per timme finns i `NIGHT_PLAN.md`. Den schemalagda körningen "Goalie nattbygge" är borttagen.
