// System design questions for desert battles. The first answer is always the correct one;
// the battle shuffles them before showing. `why` is shown after answering, right or wrong.

export type Question = { id: string; q: string; a: [string, string, string]; why: string };
export type Topic = 'design' | 'data' | 'net';

export const QUESTIONS: Question[] = [
  {
    id: 'lb',
    q: 'Vad gör en load balancer?',
    a: ['Fördelar inkommande trafik över flera servrar', 'Komprimerar data innan den sparas', 'Krypterar databasen'],
    why: 'En load balancer sprider anropen så att ingen enskild server blir överbelastad, och kan sluta skicka trafik till servrar som gått ner.',
  },
  {
    id: 'scale-h',
    q: 'Vad betyder horisontell skalning?',
    a: ['Att lägga till fler maskiner', 'Att byta till en kraftigare maskin', 'Att minska antalet användare'],
    why: 'Horisontellt = fler maskiner sida vid sida. Vertikalt = en större maskin. Horisontell skalning har inget tak på samma sätt, men kräver att systemet klarar att vara utspritt.',
  },
  {
    id: 'cache',
    q: 'Varför lägger man en cache framför en databas?',
    a: ['För att svara snabbare på vanliga läsningar', 'För att data ska bli säkrare', 'För att slippa göra backup'],
    why: 'En cache håller ofta efterfrågad data i minnet, så att man slipper fråga den långsammare databasen varje gång.',
  },
  {
    id: 'cdn',
    q: 'Vad är poängen med ett CDN?',
    a: ['Att servera filer från en plats nära användaren', 'Att köra databasfrågor snabbare', 'Att skicka mejl i stora volymer'],
    why: 'Ett CDN har kopior av bilder, video och andra statiska filer på servrar runt om i världen, så vägen till användaren blir kort.',
  },
  {
    id: 'cap',
    q: 'CAP-teoremet: vad måste ett distribuerat system välja mellan när nätverket delas (partition)?',
    a: ['Konsistens eller tillgänglighet', 'Hastighet eller kostnad', 'Läsningar eller skrivningar'],
    why: 'Vid en nätverksdelning kan systemet antingen vägra svara för att inte ge gammal data (konsistens) eller svara med risk för gammal data (tillgänglighet).',
  },
  {
    id: 'eventual',
    q: 'Vad innebär eventual consistency?',
    a: ['Alla kopior blir till slut lika, men inte direkt', 'Data kan försvinna ibland', 'Alla läsningar ger alltid senaste värdet'],
    why: 'Efter en skrivning kan olika kopior en kort stund visa olika värden. Om inga nya skrivningar kommer blir de till slut överens.',
  },
  {
    id: 'sharding',
    q: 'Vad är sharding?',
    a: ['Att dela upp data på flera databaser efter en nyckel', 'Att kopiera samma data till flera databaser', 'Att radera gammal data'],
    why: 'Sharding delar datamängden så att varje databas bara har en del, till exempel efter användar-id. Det skalar skrivningar, men frågor över flera shards blir svårare.',
  },
  {
    id: 'replication',
    q: 'Vad är huvudsyftet med replikering?',
    a: ['Att ha kopior för tillgänglighet och fler läsningar', 'Att göra varje skrivning snabbare', 'Att minska mängden lagrad data'],
    why: 'Kopior gör att systemet överlever att en maskin går ner, och läsningar kan spridas på replikerna. Skrivningar blir däremot inte snabbare.',
  },
  {
    id: 'replica-lag',
    q: 'Du skriver till primären och läser direkt från en read replica. Vad kan hända?',
    a: ['Du får gammal data på grund av replication lag', 'Skrivningen ångras', 'Repliken tar över som primär'],
    why: 'Repliker ligger ofta lite efter. Behöver du läsa det du nyss skrev, läs från primären eller vänta in repliken.',
  },
  {
    id: 'queue',
    q: 'Varför sätter man en meddelandekö mellan två tjänster?',
    a: ['För att frikoppla dem och jämna ut toppar', 'För att göra anropen synkrona', 'För att slippa ha en databas'],
    why: 'Kön tar emot jobb i den takt de kommer, och mottagaren arbetar av dem i sin egen takt. Avsändaren behöver inte vänta eller ens veta om mottagaren är uppe.',
  },
  {
    id: 'idempotent',
    q: 'Vad betyder det att en operation är idempotent?',
    a: ['Att köra den flera gånger ger samma resultat som en gång', 'Att den alltid går snabbt', 'Att den aldrig kan misslyckas'],
    why: 'Idempotens gör det säkert att försöka igen. "Sätt saldot till 100" är idempotent, "öka saldot med 100" är det inte.',
  },
  {
    id: 'dlq',
    q: 'Vad används en dead-letter queue till?',
    a: ['Meddelanden som misslyckats flera gånger hamnar där', 'Meddelanden med högst prioritet', 'Backup av hela kön'],
    why: 'I stället för att ett trasigt meddelande blockerar kön eller försöks om i all evighet läggs det åt sidan, så att någon kan undersöka det.',
  },
  {
    id: 'rate-limit',
    q: 'Vad skyddar rate limiting mot?',
    a: ['Att en klient överbelastar systemet med för många anrop', 'Att data läcker ut', 'Att hårddisken blir full'],
    why: 'En gräns per klient och tidsfönster håller systemet rättvist och uppe även när någon skickar alldeles för mycket, av misstag eller med flit.',
  },
  {
    id: 'index',
    q: 'Vad kostar ett databasindex?',
    a: ['Skrivningar blir långsammare och det tar plats', 'Läsningar blir långsammare', 'Data kan inte längre uppdateras'],
    why: 'Ett index gör sökningar snabba, men måste uppdateras vid varje skrivning och lagras på disk. Indexera det du faktiskt frågar på.',
  },
  {
    id: 'stateless',
    q: 'Varför vill man ha stateless tjänster bakom en load balancer?',
    a: ['Vilken server som helst kan ta vilket anrop som helst', 'De behöver ingen databas alls', 'De använder mindre minne'],
    why: 'Om servern inte minns något mellan anropen kan man lägga till, ta bort och starta om servrar fritt. Tillståndet bor i en databas eller cache.',
  },
  {
    id: 'consistent-hash',
    q: 'Vad löser consistent hashing?',
    a: ['Få nycklar behöver flyttas när en nod läggs till eller tas bort', 'Lösenord blir säkrare', 'Alla noder får exakt lika mycket data'],
    why: 'Med vanlig hash modulo antal noder flyttas nästan alla nycklar när antalet ändras. Consistent hashing flyttar bara en liten del.',
  },
  {
    id: 'circuit',
    q: 'Vad gör en circuit breaker?',
    a: ['Slutar anropa en tjänst som fallerar, en stund', 'Stänger av strömmen till servern', 'Krypterar trafiken mellan tjänster'],
    why: 'När en tjänst är nere slösar man inte tid och trådar på anrop som ändå misslyckas. Efter en stund testar brytaren försiktigt igen.',
  },
  {
    id: 'backoff',
    q: 'Varför använder man exponential backoff med jitter vid omförsök?',
    a: ['Så att klienterna inte försöker om samtidigt och sänker tjänsten igen', 'För att omförsöken ska gå snabbare', 'För att slippa hantera fel'],
    why: 'Längre och längre väntetider ger tjänsten tid att återhämta sig, och slumpen (jitter) sprider ut klienterna så att de inte kommer i en klump.',
  },
  {
    id: 'p99',
    q: 'Vad säger p99-latens på 300 ms?',
    a: ['99 % av anropen tar högst 300 ms', 'Genomsnittet är 300 ms', '99 % av anropen tar minst 300 ms'],
    why: 'p99 = 300 ms betyder att 99 % av anropen tar 300 ms eller mindre och den långsammaste procenten mer. Percentiler visar svansen som medelvärdet döljer, och den märks ofta av dina mest aktiva användare.',
  },
  {
    id: 'throughput',
    q: 'Vad är skillnaden mellan latens och throughput?',
    a: ['Latens är tid per anrop, throughput är anrop per tidsenhet', 'De är samma sak', 'Latens gäller disk, throughput gäller nätverk'],
    why: 'Ett system kan ha hög throughput men ändå hög latens, till exempel när det arbetar i stora batchar.',
  },
  {
    id: 'acid',
    q: 'Vad står A:et i ACID för?',
    a: ['Atomicity: allt eller inget', 'Availability: alltid tillgänglig', 'Asynchronous: sker i bakgrunden'],
    why: 'En transaktion genomförs helt eller inte alls. Dras pengar från ett konto ska de också sättas in på det andra, annars ångras allt.',
  },
  {
    id: 'sql-nosql',
    q: 'När är en relationsdatabas (SQL) ofta ett bättre val än en key-value store?',
    a: ['När du behöver joins och transaktioner över flera tabeller', 'När all data är stora videofiler', 'När du aldrig behöver söka i datan'],
    why: 'Relationsdatabaser är starka på relationer, flexibla frågor och transaktioner. Key-value stores är enkla och snabba när du slår upp på en nyckel.',
  },
  {
    id: 'blob',
    q: 'Var bör man lagra användarnas uppladdade bilder och videor?',
    a: ['I objektlagring (t.ex. S3), med en länk i databasen', 'Som rader i relationsdatabasen', 'I applikationsserverns minne'],
    why: 'Objektlagring är billig och byggd för stora filer. Databasen håller bara metadata och sökvägen.',
  },
  {
    id: 'ttl',
    q: 'Vad gör ett TTL på ett cachat värde?',
    a: ['Värdet tas bort efter en viss tid', 'Värdet låses för skrivning', 'Värdet kopieras till alla noder'],
    why: 'Time to live begränsar hur länge gammal data kan leva kvar. Kort TTL ger färskare data, lång TTL ger färre databasfrågor.',
  },
  {
    id: 'cache-aside',
    q: 'Hur fungerar cache-aside vid en läsning?',
    a: ['Kolla cachen, vid miss läs från databasen och lägg i cachen', 'Skriv alltid till cachen först och databasen senare', 'Läs alltid från databasen och jämför med cachen'],
    why: 'Applikationen sköter cachen själv: träff ger svar direkt, miss ger en databasläsning som sedan sparas i cachen till nästa gång.',
  },
  {
    id: 'hot-key',
    q: 'Vad är problemet med en hot key?',
    a: ['En enda nyckel får så mycket trafik att en nod överbelastas', 'Nyckeln har gått ut och måste förnyas', 'Nyckeln är för lång för att lagras'],
    why: 'Sharding sprider nycklar, men inte trafiken till en enskild populär nyckel. Lösningar är att cacha den, dela upp den eller sprida läsningarna.',
  },
  {
    id: 'pubsub',
    q: 'Vad kännetecknar publish/subscribe?',
    a: ['Avsändaren vet inte vilka som tar emot meddelandet', 'Varje meddelande går till exakt en mottagare', 'Mottagaren måste svara innan nästa skickas'],
    why: 'Den som publicerar skickar till ett ämne (topic). Alla som prenumererar får en kopia, och nya prenumeranter kan läggas till utan att avsändaren ändras.',
  },
  {
    id: 'websocket',
    q: 'När passar WebSockets bättre än vanliga HTTP-anrop?',
    a: ['När servern behöver skicka uppdateringar direkt, som i en chatt', 'När du laddar ner en stor fil en gång', 'När klienten bara frågar en gång om dagen'],
    why: 'En WebSocket är en öppen förbindelse åt båda håll, så servern kan skicka när något händer i stället för att klienten frågar om och om igen.',
  },
  {
    id: 'spof',
    q: 'Vad är en single point of failure?',
    a: ['En del som tar ner hela systemet om den går sönder', 'Det första felet som inträffar efter en release', 'En server som bara har en användare'],
    why: 'Man tar bort dem med redundans: flera servrar, flera zoner, repliker. Glöm inte load balancern och databasen själva.',
  },
  {
    id: 'heartbeat',
    q: 'Vad används heartbeats till i ett kluster?',
    a: ['Att upptäcka att en nod har slutat svara', 'Att synka klockorna exakt', 'Att mäta hur mycket disk som är ledig'],
    why: 'Noder skickar regelbundet "jag lever". Uteblir signalen tillräckligt länge räknas noden som död och andra tar över.',
  },
  {
    id: 'leader',
    q: 'Varför behöver vissa system leader election?',
    a: ['Så att exakt en nod bestämmer, till exempel ordningen på skrivningar', 'Så att alla noder kan skriva samtidigt', 'För att välja den snabbaste hårddisken'],
    why: 'En ledare gör det enkelt att hålla ordning. När ledaren dör måste de andra enas om en ny, utan att det blir två samtidigt (split brain).',
  },
  {
    id: 'wal',
    q: 'Vad är poängen med en write-ahead log?',
    a: ['Ändringen skrivs till en logg först, så den överlever en krasch', 'Läsningar loggas för statistik', 'Gamla rader rensas automatiskt'],
    why: 'Loggen skrivs i följd på disk, vilket går snabbt. Efter en krasch spelar databasen upp loggen och kommer tillbaka till rätt läge.',
  },
  {
    id: 'bloom',
    q: 'Vad kan ett Bloom-filter säga säkert?',
    a: ['Att ett element INTE finns i mängden', 'Att ett element finns i mängden', 'Hur många gånger ett element förekommer'],
    why: 'Ett Bloom-filter kan ge falska "kanske finns", men aldrig falska "finns inte". Det sparar onödiga uppslag mot disk.',
  },
  {
    id: 'api-gw',
    q: 'Vad gör en API gateway?',
    a: ['En gemensam ingång som sköter t.ex. inloggning, routing och rate limiting', 'Den lagrar all data för tjänsterna', 'Den bygger och testar koden'],
    why: 'Klienterna pratar med en adress. Gatewayen skickar vidare till rätt tjänst och tar hand om sådant som annars måste byggas i varje tjänst.',
  },
  {
    id: 'backpressure',
    q: 'Vad är backpressure?',
    a: ['Mottagaren signalerar att avsändaren måste sakta ner', 'Trafiken skickas tillbaka till klienten okrypterad', 'Servern startar om när minnet tar slut'],
    why: 'Utan backpressure växer köer tills minnet tar slut. Med den bromsas flödet uppströms i stället för att systemet kollapsar.',
  },
  {
    id: 'slo',
    q: 'Vad är ett SLO?',
    a: ['Ett internt mål för hur bra tjänsten ska vara, t.ex. 99,9 % lyckade anrop', 'Ett avtal med böter gentemot kunden', 'En logg över alla incidenter'],
    why: 'SLI är det du mäter, SLO är målet för mätvärdet, SLA är avtalet med kunden. SLO:t sätts oftast lite hårdare än SLA:t.',
  },
];

/** Databases and caching: the frost cave's questions. */
export const DATA_QUESTIONS: Question[] = [
  {
    id: 'd-pk',
    q: 'Vad är en primärnyckel?',
    a: ['Ett värde som unikt identifierar varje rad', 'Lösenordet till databasen', 'Den första kolumnen i varje tabell'],
    why: 'Primärnyckeln får aldrig vara tom eller dubblerad. Andra tabeller pekar på den med främmande nycklar.',
  },
  {
    id: 'd-fk',
    q: 'Vad gör en främmande nyckel (foreign key)?',
    a: ['Pekar på en rad i en annan tabell och skyddar sambandet', 'Krypterar kolumnen', 'Gör tabellen snabbare att läsa'],
    why: 'Databasen kan vägra att spara en order som pekar på en kund som inte finns, så att data inte blir inkonsekvent.',
  },
  {
    id: 'd-normal',
    q: 'Vad är huvudpoängen med normalisering?',
    a: ['Att varje uppgift lagras på ett ställe, så den inte blir motsägelsefull', 'Att alla tabeller blir lika stora', 'Att frågorna blir kortare'],
    why: 'Står kundens adress på varje order kan den bli olika på olika rader. Normaliserat finns den en gång och refereras.',
  },
  {
    id: 'd-denorm',
    q: 'Varför väljer man ibland att denormalisera?',
    a: ['För att slippa dyra joins vid läsning', 'För att spara diskutrymme', 'För att få starkare konsistens'],
    why: 'Man kopierar data för att läsningar ska gå snabbt, och betalar med mer lagring och jobbet att hålla kopiorna i synk.',
  },
  {
    id: 'd-nplus1',
    q: 'Vad är N+1-problemet?',
    a: ['En fråga för listan och sedan en ny fråga per rad i den', 'Att databasen har en nod för mycket', 'Att en tabell har en kolumn för mycket'],
    why: '100 bloggposter och en egen fråga för varje författare blir 101 frågor. Med en join eller en fråga med IN räcker det med en eller två.',
  },
  {
    id: 'd-explain',
    q: 'Vad visar EXPLAIN på en SQL-fråga?',
    a: ['Hur databasen tänker köra frågan, t.ex. om index används', 'Vem som skrev frågan', 'Hur mycket frågan kostar i kronor'],
    why: 'Frågeplanen avslöjar om databasen läser hela tabellen (full scan) eller hittar raderna via ett index.',
  },
  {
    id: 'd-composite',
    q: 'Ett index på (land, stad). Vilken fråga kan använda det bäst?',
    a: ['WHERE land = ? AND stad = ?', 'WHERE stad = ? (utan land)', 'WHERE namn = ?'],
    why: 'Sammansatta index sorteras på första kolumnen först. Utan den första kolumnen i villkoret är indexet oftast inte till hjälp.',
  },
  {
    id: 'd-isolation',
    q: 'Vad skyddar transaktionsisolering mot?',
    a: ['Att samtidiga transaktioner stör varandra, t.ex. läser varandras halvfärdiga ändringar', 'Att servern tappar ström', 'Att någon läser tabellen utan lösenord'],
    why: 'Isoleringsnivån avgör vilka avvikelser som kan uppstå när transaktioner körs samtidigt: smutsiga läsningar, läsningar som ger olika svar inom samma transaktion, förlorade uppdateringar och write skew. Högre isolering ger färre avvikelser men mindre parallellism.',
  },
  {
    id: 'd-deadlock',
    q: 'Vad är ett deadlock i en databas?',
    a: ['Två transaktioner väntar på lås som den andra håller', 'En tabell som är full', 'En fråga som tar för lång tid'],
    why: 'Ingen av dem kan fortsätta. Databasen upptäcker det och avbryter den ena, som då får försöka igen.',
  },
  {
    id: 'd-optimistic',
    q: 'Hur fungerar optimistisk låsning?',
    a: ['Man kontrollerar vid sparning att raden inte ändrats sedan man läste den', 'Man låser hela tabellen i förväg', 'Man hoppas att inga fel uppstår och loggar inget'],
    why: 'Ofta med ett versionsnummer på raden. Har någon annan hunnit ändra misslyckas sparningen och man får läsa om.',
  },
  {
    id: 'd-pool',
    q: 'Varför använder man en connection pool?',
    a: ['Att öppna en ny databasanslutning per anrop är dyrt', 'För att kryptera frågorna', 'För att kunna ha fler tabeller'],
    why: 'Poolen håller ett antal öppna anslutningar som återanvänds, och sätter samtidigt ett tak så att databasen inte dränks.',
  },
  {
    id: 'd-migration',
    q: 'Hur ändrar man ett databasschema säkert medan appen är i drift?',
    a: ['I små steg som både gammal och ny kod klarar, t.ex. lägg till kolumn först, ta bort senare', 'Stäng av appen och ändra allt på en gång', 'Ändra direkt i produktion och hoppas'],
    why: 'Expand och contract: utöka schemat, flytta koden och datan, och städa bort det gamla först när inget använder det.',
  },
  {
    id: 'd-backup',
    q: 'Vad är det viktigaste med backuper?',
    a: ['Att man faktiskt har testat att återställa från dem', 'Att de tas varje minut', 'Att de ligger på samma server som databasen'],
    why: 'En backup man aldrig återställt är bara en förhoppning. Lägg dem dessutom på en annan plats än originalet.',
  },
  {
    id: 'd-timeseries',
    q: 'Vilken typ av databas passar för mätvärden var tionde sekund från tusentals sensorer?',
    a: ['En tidsseriedatabas', 'En grafdatabas', 'Ett vanligt kalkylark'],
    why: 'Tidsseriedatabaser är byggda för många små skrivningar i tidsordning, komprimering och frågor över tidsintervall.',
  },
  {
    id: 'd-graph',
    q: 'När passar en grafdatabas bra?',
    a: ['När sambanden är det viktiga, t.ex. vänner till vänner', 'När all data är en lång lista utan samband', 'När man bara lagrar bilder'],
    why: 'Frågor som går flera steg genom relationer blir enkla och snabba, medan de kräver många joins i en relationsdatabas.',
  },
  {
    id: 'c-write-through',
    q: 'Vad innebär write-through-cache?',
    a: ['Varje skrivning går till både cachen och databasen direkt', 'Man skriver bara till cachen och aldrig till databasen', 'Cachen töms vid varje skrivning'],
    why: 'Läsningar efter en skrivning hittar då oftast färskt data i cachen, men varje skrivning tar lite längre tid. Helt garanterat är det inte: samtidiga skrivningar eller ett fel mellan de två skrivningarna kan ändå lämna gammalt data i cachen.',
  },
  {
    id: 'c-write-back',
    q: 'Vad är risken med write-back-cache?',
    a: ['Data som bara hunnit till cachen kan försvinna vid en krasch', 'Läsningar blir långsammare', 'Cachen kan aldrig bli full'],
    why: 'Skrivningarna samlas i cachen och sparas senare. Det går fort, men det som inte hunnit sparas är borta om cachen dör.',
  },
  {
    id: 'c-lru',
    q: 'Vad gör LRU-strategin när cachen är full?',
    a: ['Kastar det som inte använts på längst tid', 'Kastar det som lades in senast', 'Kastar en slumpmässig post'],
    why: 'Least recently used bygger på att det som använts nyligen sannolikt används igen snart.',
  },
  {
    id: 'c-invalidation',
    q: 'Varför sägs cache-invalidering vara svårt?',
    a: ['Det är knepigt att veta exakt när cachat data blivit inaktuellt', 'Cachen går inte att tömma', 'Det kräver alltid en omstart'],
    why: 'Data ändras på många ställen. Missar man ett ställe visar cachen gammalt värde, och tömmer man för ofta försvinner nyttan.',
  },
  {
    id: 'c-stampede',
    q: 'Vad är en cache stampede?',
    a: ['När en populär post går ut och många anrop samtidigt går till databasen', 'När cachen blir för stor för minnet', 'När två cachar har olika värden'],
    why: 'Motmedel: låt bara ett anrop bygga om värdet medan de andra väntar, eller förnya posten lite innan den går ut.',
  },
  {
    id: 'c-hit-ratio',
    q: 'Vad säger en cache hit ratio på 95 %?',
    a: ['95 av 100 läsningar hittades i cachen', 'Cachen är 95 % full', '95 % av datan är aktuell'],
    why: 'Hög träffkvot betyder att databasen avlastas. Faller den plötsligt är det ett tecken på att något ändrats i trafiken eller cachen.',
  },
  {
    id: 'c-redis',
    q: 'Varför är en in-memory-databas som Redis så snabb?',
    a: ['Den håller datan i RAM i stället för på disk', 'Den använder ingen nätverkstrafik', 'Den sparar bara en enda nyckel'],
    why: 'Minnet är mycket snabbare än disk. Priset är att minne är dyrare och att data kan försvinna utan persistens.',
  },
];

/** Networks and APIs: the cloud forest's questions. */
export const NET_QUESTIONS: Question[] = [
  {
    id: 'n-dns',
    q: 'Vad gör DNS?',
    a: ['Översätter ett namn som example.com till en IP-adress', 'Krypterar trafiken till webbplatsen', 'Lagrar webbsidornas innehåll'],
    why: 'DNS är internets telefonkatalog. Svaren cachas med ett TTL, därför kan det dröja innan en ändring syns överallt.',
  },
  {
    id: 'n-tcp-udp',
    q: 'Vad är den största skillnaden mellan TCP och UDP?',
    a: ['TCP garanterar ordning och leverans, UDP gör det inte', 'UDP är alltid krypterat', 'TCP används bara för e-post'],
    why: 'UDP skickar och hoppas. Det passar röstsamtal och spel där ett sent paket ändå är värdelöst, medan TCP passar när allt måste komma fram.',
  },
  {
    id: 'n-404',
    q: 'Vad betyder HTTP-statuskoden 404?',
    a: ['Resursen hittades inte', 'Servern kraschade', 'Du saknar behörighet'],
    why: '4xx betyder att felet ligger hos anroparen, 5xx att servern misslyckades.',
  },
  {
    id: 'n-401-403',
    q: 'Vad är skillnaden mellan 401 och 403?',
    a: ['401: inga giltiga inloggningsuppgifter. 403: servern vägrar, även om du är inloggad', '401: servern är nere. 403: sidan har flyttat', 'Ingen, de betyder samma sak'],
    why: '401 betyder att anropet saknar giltig autentisering och kan lyckas med rätt uppgifter. 403 betyder att servern förstod anropet men vägrar. Det gäller oavsett om du är inloggad, och att logga in igen hjälper oftast inte.',
  },
  {
    id: 'n-429',
    q: 'Vad betyder statuskoden 429?',
    a: ['För många anrop, sakta ner', 'Begäran var för stor', 'Servern är under underhåll'],
    why: 'Too Many Requests är rate limitingens svar. Ofta skickas en Retry-After-header som säger hur länge man ska vänta.',
  },
  {
    id: 'n-503',
    q: 'Vad betyder 503 Service Unavailable?',
    a: ['Servern kan inte ta emot anrop just nu, försök senare', 'Klienten skickade fel data', 'Resursen är borttagen för alltid'],
    why: 'Typiskt vid överlast eller underhåll. Klienter bör försöka igen med backoff.',
  },
  {
    id: 'n-put-post',
    q: 'Vilken HTTP-metod är idempotent: PUT eller POST?',
    a: ['PUT', 'POST', 'Båda'],
    why: 'PUT ersätter resursen med det du skickar, så samma anrop två gånger ger samma resultat. POST skapar ofta något nytt varje gång.',
  },
  {
    id: 'n-get',
    q: 'Vad bör ett GET-anrop aldrig göra?',
    a: ['Ändra data på servern', 'Returnera JSON', 'Använda query-parametrar'],
    why: 'GET ska vara säkert att upprepa och cacha. Webbläsare, proxyer och sökrobotar kan skicka GET när de vill.',
  },
  {
    id: 'n-pagination',
    q: 'Varför är cursor-baserad paginering ofta bättre än offset?',
    a: ['Den hoppar inte över eller dubblerar rader när data ändras', 'Den kräver ingen databas', 'Den returnerar alltid alla rader'],
    why: 'Med OFFSET flyttas sidorna om någon lägger till en rad. En cursor pekar på var du var, och den är dessutom snabbare på stora tabeller.',
  },
  {
    id: 'n-versioning',
    q: 'Varför versionerar man ett publikt API (t.ex. /v2/)?',
    a: ['För att kunna ändra det utan att knäcka befintliga klienter', 'För att det blir snabbare', 'För att slippa dokumentation'],
    why: 'Klienter uppdateras i sin egen takt. Gamla versioner får leva vidare en tid och fasas ut med god framförhållning.',
  },
  {
    id: 'n-tls',
    q: 'Vad ger TLS (https) för skydd?',
    a: ['Kryptering och att du pratar med rätt server', 'Skydd mot buggar i servern', 'Snabbare sidladdning'],
    why: 'Certifikatet bevisar serverns identitet och trafiken blir oläsbar för någon som avlyssnar på vägen.',
  },
  {
    id: 'n-rtt',
    q: 'Varför tar ett anrop från Stockholm till en server i Australien minst ett par hundra ms?',
    a: ['Avståndet: ljuset i fibern behöver tid, och kablarna går långa omvägar', 'Servrar i Australien är långsammare', 'Det beror på tidsskillnaden'],
    why: 'Fågelvägen är ungefär 15 600 km och ljus i fiber går cirka 200 000 km/s, så bara fysiken ger runt 155 ms fram och tillbaka. Omvägar i kablarna och routrar längs vägen gör att det i praktiken ofta blir 250–300 ms. Därför placerar man servrar och CDN nära användarna.',
  },
  {
    id: 'n-keepalive',
    q: 'Vad sparar man på med keep-alive (återanvända anslutningar)?',
    a: ['Tiden det tar att öppna en ny anslutning och göra TLS-handskakningen', 'Diskutrymme på servern', 'Antalet DNS-servrar'],
    why: 'Varje ny anslutning kostar flera rundresor innan första byten skickas. Att återanvända den gör följande anrop snabbare.',
  },
  {
    id: 'n-http2',
    q: 'Vad är en stor fördel med HTTP/2?',
    a: ['Många anrop kan gå samtidigt över en enda anslutning', 'Den kräver ingen server', 'Den fungerar utan internet'],
    why: 'Multiplexing gör att små filer inte behöver köa bakom varandra eller öppna många anslutningar.',
  },
  {
    id: 'n-cors',
    q: 'Vad styr CORS?',
    a: ['Vilka andra webbplatser som får läsa svaren från ditt API i en webbläsare', 'Hur snabbt ditt API svarar', 'Vilka IP-adresser som får pinga servern'],
    why: 'Webbläsaren skickar ofta anropet ändå, men låter inte sidan läsa svaret om inte servern tillåter det med headers som Access-Control-Allow-Origin. Det gäller andra origins: schema, värd och port, inte bara domänen.',
  },
  {
    id: 'n-jwt',
    q: 'Vad är typiskt för en JWT-token?',
    a: ['Den bär signerade uppgifter som servern kan kontrollera utan databasuppslag', 'Den är alltid krypterad så ingen kan läsa den', 'Den gäller för evigt'],
    why: 'Signaturen hindrar förfalskning, men innehållet är bara kodat, inte hemligt. Ge korta livstider, eftersom de är svåra att återkalla.',
  },
  {
    id: 'n-oauth',
    q: 'Vad löser OAuth?',
    a: ['Att en app får begränsad åtkomst åt dig utan att få ditt lösenord', 'Att lösenord lagras säkrare i databasen', 'Att servern blir snabbare'],
    why: 'Du loggar in hos tjänsten själv och godkänner vad appen får göra. Appen får en token med just de rättigheterna.',
  },
  {
    id: 'n-webhook',
    q: 'Vad är en webhook?',
    a: ['Tjänsten anropar din URL när något händer', 'Du frågar tjänsten var femte sekund om något hänt', 'En krok som håller kvar anslutningen'],
    why: 'I stället för polling meddelar tjänsten dig. Verifiera signaturen och gör mottagningen idempotent, för samma händelse kan komma två gånger.',
  },
  {
    id: 'n-etag',
    q: 'Vad används en ETag till?',
    a: ['Att fråga "har det här ändrats?" och få 304 om inte', 'Att märka vem som skapade resursen', 'Att kryptera svaret'],
    why: 'Klienten skickar sin ETag i If-None-Match. Har inget ändrats svarar servern 304 Not Modified utan att skicka innehållet igen.',
  },
  {
    id: 'n-grpc',
    q: 'Vad kännetecknar gRPC jämfört med ett vanligt JSON-API?',
    a: ['Ett strikt kontrakt och kompakt binärt format, populärt mellan tjänster', 'Det fungerar bara i webbläsare', 'Det kan inte skicka fel'],
    why: 'Protobuf-scheman ger typade klienter och små meddelanden. JSON över HTTP är enklare att läsa och felsöka för människor.',
  },
];

/** The questions asked in each world's battles. */
export function poolFor(topic: Topic): Question[] {
  return topic === 'data' ? DATA_QUESTIONS : topic === 'net' ? NET_QUESTIONS : QUESTIONS;
}

/** Every question in the game (for counting progress). */
export const ALL_QUESTIONS: Question[] = [...QUESTIONS, ...DATA_QUESTIONS, ...NET_QUESTIONS];

