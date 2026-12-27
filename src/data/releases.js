export const APP_RELEASES = [
  {
    version: 'v4.1.1',
    date: '2026. 12. 27.',
    time: '13:58',
    changes: [
      'Telefonos nézetben összecsukható pakli-mechanizmus a visszaszámlálókhoz: ha egynél több aktív visszaszámláló van, alapértelmezésben csak a legfelső látszik teljes méretben, alatta pedig a következő kártyák színkódolt, enyhén kilátszó rétegei jelennek meg',
      'Lebegő „+N” / „Kevesebb” gomb a visszaszámláló-pakli jobb alsó sarkában sima lenyitás és visszacsukás animációval (világos, sötét és OLED tématámogatással), amely 1 aktív visszaszámláló esetén automatikusan elrejtőzik'
    ]
  },
  {
    version: 'v4.1.0',
    date: '2026. 12. 25.',
    time: '11:50',
    changes: [
      'Tablet GPU-kompatibilitás és automatikus Lite-GPU mód: gyengébb GPU-jú vagy kevesebb RAM-mal rendelkező eszközökön automatikusan kikapcsol a soronkénti backdrop-blur és a fix háttér-mesh, kártyaszintű no-repeat/background-clip védelemmel',
      'Lebegő, lekerekített pop-up ablakok minden nézeten: a modálok mobilon és tableten sem teljes képernyősek, megmarad a blurös háttér és a scroll lock, minden szerkeszthető ablakban nem mentett módosítás figyelmeztetéssel',
      'Új tárgy alapértelmezett küszöbök (40 / 60 pont) felfelé kerekített számolással (39,5 / 59,5), valamint automatikus tartalom-szinkronizálás kollokvium, vizsgakurzus és intenzív heti típusváltáskor',
      'Letisztult dashboard kártyák és KPI-sáv: felirat nélküli jegyjelvény, outline-olt jelenlegi jegy függőben lévő ZH/vizsga/Joker ZH esetén, középre igazított X ikon, valamint „Korrigált-kreditindex (ösztöndíjhoz)” és „Súlyozott átlag (átsoroláshoz)” feliratok',
      'Frissített GDPR-tájékoztató (v2026.12.25) és a jelenlegi v4.0.0 felülethez igazított interaktív bemutató'
    ]
  },
  {
    version: 'v4.0.0',
    date: '2026. 12. 25.',
    time: '00:12',
    changes: [
      'Teljes v4.0.0 „Editorial Academic Bento” arculat könnyű Tactile Layered Depth mélységhatással: a nehéz Frosted/Liquid Glass (backdrop-blur) effektek kikerültek, helyettük letisztult, többrétegű árnyékos, gyors 120 Hz-es felületek, meleg papírfehér (#F7F6F2) világos mód, mély grafit (#0C0D10) sötét mód, valódi OLED mód és Plus Jakarta Sans + JetBrains Mono tipográfia',
      'Újratervezett Editorial tantárgykártyák felső 3px-es státuszcsíkkal: egységes, hangsúlyos pontszám-kijelzés finom bontással, egyetlen fókuszált következő mérföldkő-sor, letisztult jegyjelvények és kompakt jelenlét-lábléc',
      'Féléves dashboard átalakítása: egyesített „Ma esedékes / Eredményre vár” kétfüles teendőkártya, kattintható kompakt KPI-szalag (Aláírások, Teljesítve, KKI, Súlyozott átlag), 1-kattintásos Szimulátor kapcsoló a fejlécben, valamint közvetlen gyors-eszköztár (+ Új tárgy, Átlagszámoló, Joker ZH) a kártyák felett a lebegő takaró gomb helyett',
      'Új, mélységhatású alsó navigációs dokk az arculathoz illeszkedő, nagy kontrasztú borostyán (#F59E0B / #FBBF24) aktív gombbal (világos, sötét és OLED módban is tökéletesen látható), mobil 7 napos napválasztó naptárszalag és egymás alatti kompakt visszaszámláló lista',
      'Tantárgy adatlap ragadós (sticky) összefoglaló sávval görgetés közben is, valamint többszínű szegmentált képzési kreditsáv és kompaktabb főoldal',
      'Közvetlen jelenlét-jelölés (Ott voltam / Hiányzás) és balra-jobbra húzható (swipe) napváltás a mobil Naptárban, „Mire fókuszáljak?” prioritás-nézet a Félév statisztikáiban, valamint élő Offline mód jelző (Firestore helyi cache szinkronizálással)'
    ]
  },
  {
    version: 'v3.20.5',
    date: '2026. 12. 24.',
    time: '23:53',
    changes: [
      'Tárgyfelvételnél és szerkesztésnél az alapértelmezett aláírás-minimum 39,5 pontra, a megajánlott jegy minimuma pedig 59,5 pontra módosult, és a pontszámmezők mostantól tizedes tört értékeket (pl. 39,5 / 59,5) is hibamentesen elfogadnak',
      'Egységes egyetemi kerekítési szabály: egész számként megadott ponthatárnál (pl. 40 vagy 60 pont) a fél ponttal alacsonyabb eredmény (39,5 / 59,5) is teljesítettnek számít, míg tizedes törtben megadott határnál pontosan a megadott érték elérése szükséges',
      'Az új tárgy felvétele ablak felső folyamatjelzőjének sávjai egy szintbe kerültek, és minden lépésnél felül a sorszám, alatta pedig a lépés neve jelenik meg'
    ]
  },
  {
    version: 'v3.20.4',
    date: '2026. 12. 21.',
    time: '16:31',
    changes: [
      'Teljesítménybeli javítások'
    ]
  },
  {
    version: 'v3.20.3',
    date: '2026. 12. 19.',
    time: '21:57',
    changes: [
      'Teljesítmény- és animációoptimalizálás a 60/120 Hz-es akadásmentes működésért: a 03 Liquid Notch alsó menüsáv rugófizikája közvetlen DOM-referenciákon (0 React újrarenderelés/képkocka) és React.memo védelemmel fut',
      'Azonnali reakcióidő fülváltáskor: a nézetváltások React 19 startTransition segítségével nem blokkoló módon történnek, megszűnt a dupla görgetési újraszámolás (reflow), és a lebegő gömb 0 ms késleltetéssel indul el',
      'Mobilos GPU-tehermentesítés: a többrétegű backdrop-filter elmosás csak a valódi lebegő/ragadós elemeken (felső fejléc, alsó Liquid Notch sáv, legördülő panelek) marad meg, valamint eltávolításra került a globális will-change rétegképzés a gombokról'
    ]
  },
  {
    version: 'v3.20.2',
    date: '2026. 12. 19.',
    time: '21:39',
    changes: [
      'Megújult az alsó navigációs sáv: bevezetésre került a 03 Liquid Notch (Liquid Glass) kialakítás, amely egységesíti a Főoldal, Félév, Naptár és Menü menüpontokat egyetlen áttetsző üvegsávba',
      'Az aktív nézet ikonja lebegő Liquid Glass gömbben emelkedik ki a sáv felső élébe simuló homorú kivágás (notch) felett, és fülváltáskor rugós fizikával, folyékonyan siklik át az új menüpont fölé',
      'Teljes körű Világos, Sötét és OLED tématámogatás az új alsó menüsávhoz'
    ]
  },
  {
    version: 'v3.20.1',
    date: '2026. 12. 18.',
    time: '00:20',
    changes: [
      'A dashboard tantárgykártyáin a függőben lévő Joker ZH-hoz tartozó lila teljesítendő pontszám-kiírás kapott egy jól látható „JOKER ZH” jelvényt és ikont, így egyértelműen látszik, hogy a kiírt célpontszám a Joker ZH-ra vonatkozik',
      'Frissítésre figyelmeztető értesítő javítása: csak ténylegesen újabb verzió vagy új build érkezésekor jelenik meg, frissítés után pedig nem ugrik fel újra',
      'Háttérbeli analitikai és stabilitási fejlesztések'
    ]
  },
  {
    version: 'v3.20.0',
    date: '2026. 12. 17.',
    time: '21:00',
    changes: [
      'A főoldali félévkártyákon a teljesített / felvett kreditek mellett megjelent a teljesített / összes tantárgy száma is, alattuk pedig teljes szélességű téglalapban a Korrigált kreditindex (KKI)',
      'Új konfettis gratuláló felugró ablak („Gratulálok! Félév teljesítve!”): minden alkalommal megjelenik a félévbe lépéskor, ha minden tantárgy teljesítve van és nincs függőben lévő Joker ZH — az animált „Megnézem az eredményeimet” gomb közvetlenül a Félév statisztikái oldalra visz'
    ]
  },
  {
    version: 'v3.19.38',
    date: '2026. 12. 16.',
    time: '11:06',
    changes: [
      'Értesítési hibajavítások: az időponttal rendelkező események (ZH, vizsga, gyakorlat, előadás, Joker ZH) értesítői pontosabban és megbízhatóbban érkeznek meg, és ha az időpont megváltozik, az új időponthoz újra elküldi az értesítést (nem csak egyszer)'
    ]
  },
  {
    version: 'v3.19.37',
    date: '2026. 12. 16.',
    time: '10:44',
    changes: [
      'Értesítési hibajavítások: javítva az időzített emlékeztetők (ZH, vizsga, gyakorlat, előadás) indítási és pótlási ablaka, valamint a kézbesítés utáni tag-rögzítés, így a számonkérések előtti értesítések megbízhatóan megérkeznek'
    ]
  },
  {
    version: 'v3.19.36',
    date: '2026. 12. 16.',
    time: '09:47',
    changes: [
      'Frissítési értesítő (popup) verziószámának javítása: csak a ténylegesen új verziószámot jeleníti meg, ha az eltér az aktuális verziótól, és soha nem mutatja a jelenlegi verziót újként'
    ]
  },
  {
    version: 'v3.19.35',
    date: '2026. 12. 16.',
    time: '09:42',
    changes: [
      'Vizsgakurzus max pontszámának szinkronizálása a Vizsgaeredmény fejlécében: a „Max: ... pont” felirat mostantól a módosított max pontszámot (st.examCourseMax) mutatja a fix 100 pont helyett'
    ]
  },
  {
    version: 'v3.19.34',
    date: '2026. 12. 16.',
    time: '09:37',
    changes: [
      'Üres képernyő hiba javítása vizsga max pont törlésekor: a tételszerkesztő fejlécében az st helyett a 100-as alapértelmezett értékre esik vissza, ha a max pont mező üres'
    ]
  },
  {
    version: 'v3.19.33',
    date: '2026. 12. 16.',
    time: '09:32',
    changes: [
      'Vizsgakurzusok max pontszámának módosíthatósága: a tételszerkesztő ablakban mostantól a vizsgakurzusok max pontszáma is szabadon szerkeszthető (alapértelmezetten 100 pont)'
    ]
  },
  {
    version: 'v3.19.32',
    date: '2026. 12. 16.',
    time: '09:28',
    changes: [
      'Automatikus vizsga max pontszámának módosíthatósága: a tételszerkesztő ablakban mostantól szerkeszthető az automatikus vizsgák max pontszáma is (alapértelmezetten 100 pont)'
    ]
  },
  {
    version: 'v3.19.31',
    date: '2026. 12. 16.',
    time: '08:12',
    changes: [
      'További hibajavítások'
    ]
  },
  {
    version: 'v3.19.30',
    date: '2026. 12. 16.',
    time: '07:43',
    changes: [
      'Értesítési hibajavítások'
    ]
  },
  {
    version: 'v3.19.29',
    date: '2026. 12. 16.',
    time: '00:42',
    changes: [
      'Hibajavítások'
    ]
  },
  {
    version: 'v3.19.28',
    date: '2026. 12. 15.',
    time: '23:29',
    changes: [
      'Build hiba javítása a mentett piszkozat kártyán (hiányzó lezáró > a külső konténer div címkén a 30328. sorban)'
    ]
  },
  {
    version: 'v3.19.27',
    date: '2026. 12. 15.',
    time: '23:25',
    changes: [
      'Faliújság nem mentett módosítások figyelmeztetés: elkattintáskor, kilépéskor és Esc/vissza gombnál felugró ablak figyelmeztet, opcióval a piszkozatként való mentésre',
      'Faliújság piszkozat funkció: a még nem publikált közlemények elmenthetők piszkozatként, később folytathatók vagy törölhetők'
    ]
  },
  {
    version: 'v3.19.26',
    date: '2026. 12. 15.',
    time: '23:12',
    changes: [
      'Visszaszámlálók 2 oszlopos soronkénti elrendezése (md:grid-cols-2), hogy minden felirat kényelmesen kiférjen',
      'A „Ma esedékes” és „Eredményre vár” kártyák egy sorban (lg:grid-cols-2) jelennek meg',
      'Verziókövető összesítő számláló: megszámolja az összes létező verziót, és ebből bontja ki a havi, heti és napi frissítések számát (és arányát)'
    ]
  },
  {
    version: 'v3.19.25',
    date: '2026. 12. 15.',
    time: '23:10',
    changes: [
      'Visszaszámlálók 2 oszlopos soronkénti elrendezése (md:grid-cols-2), hogy minden felirat kényelmesen kiférjen',
      'A „Ma esedékes” és „Eredményre vár” kártyák egy sorban (lg:grid-cols-2) jelennek meg',
      'Verziókövető összesítő számláló: megszámolja az összes létező verziót, és ebből bontja ki a havi, heti és napi frissítések számát (és arányát)'
    ]
  },
  {
    version: 'v3.19.24',
    date: '2026. 12. 15.',
    time: '22:46',
    changes: [
      'Javítva a „Ma esedékes” és az „Eredményre vár” kártyák elrendezése: a kártyák csak akkor kerülnek egymás mellé egy sorba (lg:grid-cols-2), ha valamelyikben tényleges teendő van, üres állapotban pedig kompakt sávként maradnak'
    ]
  },
  {
    version: 'v3.19.23',
    date: '2026. 12. 15.',
    time: '22:42',
    changes: [
      'Nagyobb képernyőkön a visszaszámláló csempék 2–3 oszlopos rácsba rendeződnek (md:grid-cols-2 lg:grid-cols-3), a „Ma esedékes” és az „Eredményre vár” csempék pedig egy sorba kerülnek (lg:grid-cols-2) a kevesebb görgetés érdekében'
    ]
  },
  {
    version: 'v3.19.22',
    date: '2026. 12. 15.',
    time: '22:27',
    changes: [
      'A Félév statisztikái gomb háttérmintája teljesen törésmentes, folytonos loopra állítva: páros cellaszám (24) és 3 másolt blokk (-33.3333%) biztosítja, hogy a mintázat az átmenetnél sose ugorjon vagy törjön meg'
    ]
  },
  {
    version: 'v3.19.21',
    date: '2026. 12. 15.',
    time: '22:21',
    changes: [
      'A nagy animált Félév statisztikái gomb küszöbe pontosítva: 3 ZH-s tárgynál legalább 2 kész ZH, 2 ZH-s tárgynál legalább 1 kész ZH szükséges, az 1 ZH-s tárgyak pedig nem számítanak bele'
    ]
  },
  {
    version: 'v3.19.20',
    date: '2026. 12. 15.',
    time: '22:13',
    changes: [
      'Eltávolítva a Félév statisztikái ikon pulzálása, a pattern animáció folytonos loopra finomítva',
      'A jelenléti statisztikákból kiszűrve azok a tárgyak, amelyeknek nincs gyakorlatuk vagy előadásuk (0 alkalom)',
      'A Félév statisztikái gomb kis kompakt gombként jelenik meg, amíg a ZH-s tárgyakból nincs legalább 2 megírt ZH eredmény, és csak utána vált nagy, hangsúlyos animált kártyára'
    ]
  },
  {
    version: 'v3.19.19',
    date: '2026. 12. 15.',
    time: '22:03',
    changes: [
      'Piros figyelmeztető sáv a ZH-k szekcióban, ha valamelyik ZH max pontszáma üres (a CoSpace tárgy előadás színterében a Tantárgyleírás Excel fájl Tárgyteljesítési feltételek munkalapján érhető el)'
    ]
  },
  {
    version: 'v3.19.18',
    date: '2026. 12. 15.',
    time: '21:55',
    changes: [
      'Visszaállítva a ZH pontok minimum mező sima számértékre (megajanlottMinZH)'
    ]
  },
  {
    version: 'v3.19.17',
    date: '2026. 12. 15.',
    time: '21:47',
    changes: [
      'Új tárgy létrehozásakor 3 kredit esetén automatikusan 2 ZH, 6 kredit esetén pedig automatikusan 3 ZH kerül felvételre'
    ]
  },
  {
    version: 'v3.19.16',
    date: '2026. 12. 15.',
    time: '21:44',
    changes: [
      'Tárgyfelvételnél és tárgyszerkesztésnél a „ZH pontok minimum” mező átnevezve „ZH összpontszám %”-ra, és százalékos (%) érték alapján számolja a ZH-minimumot a ZH összpontszám-keretből'
    ]
  },
  {
    version: 'v3.19.15',
    date: '2026. 12. 15.',
    time: '20:28',
    changes: [
      'Faliújság olvasottság korrekciója a poszt közzétételi ideje és a felhasználók utolsó aktivitása alapján: a felugró ablakban megjelenő közleményeknél a poszt közzététele után aktív (és az adott célközönségbe tartozó) felhasználókat is olvasottként számolja'
    ]
  },
  {
    version: 'v3.19.14',
    date: '2026. 12. 15.',
    time: '20:25',
    changes: [
      'Faliújság olvasottság pontosítása visszamenőleges adatok nélkül: a bejegyzések kizárólag a ténylegesen rögzített olvasókat (readByUids) mutatják, és a kézi/visszamenőleges becslési korrekció eltávolításra került'
    ]
  },
  {
    version: 'v3.19.13',
    date: '2026. 12. 15.',
    time: '20:23',
    changes: [
      'Visszamenőleges olvasottsági létszám beállítása Adminnak a faliújságon: minden bejegyzésnél szerkeszthető a megtekintők száma (pl. korábbi olvasások hozzáadása), amely a tényleges olvasókkal együtt kerül kiszámításra'
    ]
  },
  {
    version: 'v3.19.12',
    date: '2026. 12. 15.',
    time: '20:20',
    changes: [
      'Új „Rendszeres felhasználók” mutató az App statisztika menüben: kiszámolja azoknak a hallgatóknak a számát, akik az elmúlt 7 napban (heti legalább 1-szer) megnyitották az alkalmazást'
    ]
  },
  {
    version: 'v3.19.11',
    date: '2026. 12. 15.',
    time: '20:16',
    changes: [
      'Megbízhatóbb faliújság olvasottság-rögzítés és számlálás: az olvasás a readByUids tömb mellett a felhasználó appUsers profiljában is rögzítésre kerül, és az admin nézet mindkét forrást összefésüli'
    ]
  },
  {
    version: 'v3.19.10',
    date: '2026. 12. 15.',
    time: '18:12',
    changes: [
      'Javítva az Órarend import gomb és a hiányos tárgyak számlálója: a számított végzési időpontot már hiánytalan kitöltésként kezeli, és a gomb eltűnik, ha minden tárgy minden alkalma ki van töltve'
    ]
  },
  {
    version: 'v3.19.9',
    date: '2026. 12. 15.',
    time: '18:04',
    changes: [
      'Végzés időpontjának tényleges beírása az ÓÓ:PP mezőbe: amikor megvan a kezdés időpontja (pl. 08:20) és a végzés még üres, a befejezési időpont mező (sess.endTime) már megjelenítésnél is automatikusan megkapja a számított végzési időpontot (09:50), és a jobb oldali összegző sávot is letisztítottuk, hogy ne ismételje ugyanazt a dátumot és időt'
    ]
  },
  {
    version: 'v3.19.8',
    date: '2026. 12. 15.',
    time: '17:58',
    changes: [
      'Automatikus befejezési időpont kitöltése a sorok végén látható időtartomány alapján: ha a sor végén megjelenik az időintervallum (pl. 2026.09.01. 08:20 - 09:50), a befejezési időpont (endTime) is automatikusan mentésre kerül, és a kézi szerkesztéskor is automatikusan kiszámítja a végzést kezdés megadásakor'
    ]
  },
  {
    version: 'v3.19.7',
    date: '2026. 12. 15.',
    time: '17:46',
    changes: [
      'Külön befejezési időpont mező (ÓÓ:PP) a gyakorlatok és előadások soraiban: a kezdési időpont mellett közvetlenül megjelenik a befejezési időpont mezője is, ahová a Neptun órarend import beírja a B oszlop végzését',
      'Azonnali „Órarend import” gomb: ha akár egyetlen dátum, kezdés vagy befejezés időpont is hiányzik a félév tárgyainál, azonnal megjelenik a féléves dashboardon az Órarend import gomb'
    ]
  },
  {
    version: 'v3.19.6',
    date: '2026. 12. 15.',
    time: '17:40',
    changes: [
      'Órarend import befejezési időponttal (Neptun B oszlop): a Neptun naptár export B („Befejezés”) oszlopából mostantól a végzés időpontja is beolvasásra és megjelenítésre kerül (ÉÉÉÉ.HH.NN. óó:pp - óó:pp formátumban)',
      'Frissített külső naptár szinkronizálás (.ics és Google Naptár): a beimportált kezdés és végzés időponttal exportálja az órákat, és egységes elnevezéssel jeleníti meg őket — E | [tárgy neve], GY | [tárgy neve], [sorszám]. ZH | [tárgy neve] és VIZSGA | [tárgy neve]'
    ]
  },
  {
    version: 'v3.19.5',
    date: '2026. 12. 15.',
    time: '17:24',
    changes: [
      'Pontosabb faliújság olvasottsági számlálás: az olvasás rögzítése már nem akadt el akkor, ha az adott pillanatban a helyi noticeboardItems tömb még nem frissült be, így minden felhasználó elolvasása (akár az új v3.19.4-es verziót futtatja, akár még a régebbit) megbízhatóan bekerül a readByUids listába'
    ]
  },
  {
    version: 'v3.19.4',
    date: '2026. 12. 15.',
    time: '17:12',
    changes: [
      'Mobilbarát NEXUS gomb elhelyezés: telefonos nézetben a NEXUS órarendtervező gomb lekerült a visszaszámlálók fölé egy teljes szélességű, kényelmesen koppintóható kártyaként, míg asztali nézetben továbbra is a felső fejlécben a Visszajelzés mellett található',
      'Faliújság olvasottsági számláló (csak Adminnak): minden közzétett faliújság-bejegyzés alján láthatóvá vált, hogy hány egyedi felhasználó olvasta el az üzenetet'
    ]
  },
  {
    version: 'v3.19.3',
    date: '2026. 12. 15.',
    time: '16:37',
    changes: [
      'Új Admin kapcsoló a Menü és beállítások oldalon: a „NEXUS órarendtervező gomb (Admin)” kapcsolóval valós időben ki- és bekapcsolható a felső fejlécben megjelenő NEXUS gomb minden felhasználó számára'
    ]
  },
  {
    version: 'v3.19.2',
    date: '2026. 12. 15.',
    time: '16:33',
    changes: [
      'Egységesített gombmagasság a felső fejlécben: a NEXUS órarendtervező, a Visszajelzés és az értesítési csengő gomb mostantól pontosan ugyanakkora magasságú mobilon és asztali nézetben is'
    ]
  },
  {
    version: 'v3.19.1',
    date: '2026. 12. 15.',
    time: '16:26',
    changes: [
      'Új NEXUS órarendtervező gyorsgomb a felső fejlécben a Visszajelzés mellett („Tervezd meg az órarended:” + NEXUS logó), amely közvetlenül a https://nexus-uni.pages.dev/ oldalra irányít'
    ]
  },
  {
    version: 'v3.19.0',
    date: '2026. 12. 15.',
    time: '15:56',
    changes: [
      '120 Hz-es GPU-optimalizált animációk: eltávolítottuk a dinamikus blur-animációkat az oldalszintű, kártya- és modális átmenetekből, így mobilon is stabil 60/120 fps-sel fut minden mozgás',
      'Azonnali reakcióidő gépelésnél és koppintásnál: a napi teendők és az eredményre váró tételek pontbeíró mezői önálló helyi komponensbe kerültek (billentyűleütésenként nem rajzolják újra az egész alkalmazást), a jelenlét-jelölések pedig optimista UI frissítést kaptak',
      'Gyorsabb görgetés és stabilabb kártyamemoizálás: useCallback stabilizálta a tantárgykártyák eseménykezelőit, a touch-action: manipulation megszüntette a mobilos érintési késleltetést, a content-visibility: auto pedig tehermentesíti a képernyőn kívüli kártyák rajzolását'
    ]
  },
  {
    version: 'v3.18.2',
    date: '2026. 12. 15.',
    time: '15:46',
    changes: [
      'Visszaállítva a különálló, alapértelmezetten nyitott „Ma esedékes” és „Eredményre vár” ablak a féléves dashboard tetején, így a mai teendők és az eredményre váró tételek azonnal szem előtt vannak'
    ]
  },
  {
    version: 'v3.18.1',
    date: '2026. 12. 15.',
    time: '15:38',
    changes: [
      'Hibajavítások: az egységes „Napi teendők & eredmények” sávban mostantól hiánytalanul megjelennek az „Eredményre vár” szekció tételei is a helyben történő pontbeírással, valamint javítottuk a „JOKER ZH VÁRAKOZIK” kártyán megjelenő dátum és időpont olvashatóságát világos módban'
    ]
  },
  {
    version: 'v3.18.0',
    date: '2026. 12. 15.',
    time: '15:26',
    changes: [
      'Jelentős sebesség- és teljesítményoptimalizálás: a másodpercenkénti visszaszámláló időzítő izolált komponensbe került (így nem rajzolja újra másodpercenként a teljes alkalmazást), a tantárgykártyák React.memo gyorsítást kaptak, és csökkentettük a mobilos GPU-terhelést okozó többszörös blur rétegeket',
      'Letisztultabb féléves dashboard: a „Ma esedékes” és az „Eredményre vár” értesítések egyetlen kompakt, lenyitható napi sávban jelennek meg, az „Órarend import” gomb pedig a bal alsó sarokból átkerült a Tantárgyak fejlécsorába',
      'Átláthatóbb tantárgykártya-hierarchia: a kredit, a tárgybesorolás és a ZH-számláló egységes, visszafogott másodlagos sorként jelenik meg a tárgy neve alatt, így az élénk színes jelvények kizárólag a valódi státuszokat (Teljesítve, Vizsga, Megajánlott, Nincs teljesítve) emelik ki'
    ]
  },
  {
    version: 'v3.17.0',
    date: '2026. 12. 15.',
    time: '08:56',
    changes: [
      'Új 3. tárgybesorolás: „Kötelezően választott” a Kötelező és a Szabadon választott mellett — megjelenik a főoldali képzési kreditelőrehaladásban is ugyanabban a sorban, saját szerkeszthető maximum kreditszámmal',
      'A „Kötelezően választott” besorolás kiválasztható új tantárgy felvételekor, a tárgyak beállításaiban és a múltbéli félévek importálásánál is',
      'Véletlen besorolásváltás megelőzése: a féléves dashboard tantárgykártyáin lévő besorolás-jelvényre kattintva többé nem vált át a tárgy típusa (a módosítás a tárgy Beállítások menüjében érhető el)'
    ]
  },
  {
    version: 'v3.16.1',
    date: '2026. 12. 14.',
    time: '20:59',
    changes: [
      'Visszaszámlálók státusz szerinti egységes színkódolása világos, sötét és OLED módban is: a „Folyamatban” státuszú (aktív időszakos) visszaszámlálók sötét zöld, a „múlva” státuszúak kék, a „Hamarosan” státuszúak pedig szürke színt kaptak',
      'Bugok és egyéb hibajavítások: az intenzív heti kurzusok kézzel beírt (2–5) érdemjegy esetén is teljesített tárgyként jelennek meg'
    ]
  },
  {
    version: 'v3.16.0',
    date: '2026. 12. 14.',
    time: '12:48',
    changes: [
      'Új „Félévek összehasonlítása (KKI & ZH / Vizsga átlag)” kettős tengelyű oszlop- és vonaldiagram a Félév statisztikái oldalon a Legjobb / Legrosszabb ZH-k alatt: oszlopdiagramon mutatja a jelenlegi és a korábbi félévek korrigált kreditindexét (KKI), vonaldiagramon pedig az átlagos ZH / vizsga eredményeket',
      'Automatikus szöveges összehasonlító elemzés a grafikon alatt: kiszámolja, hány ponttal és százalékkal jobb vagy alacsonyabb a jelenlegi KKI az előző félévnél, a korábbi rekordodnál és az 1. félévnél, valamint hány százalékponttal változott a ZH / vizsga átlag',
      'Intenzív heti kurzusok letisztítása: eltávolítva a duplikált gyakorlati vizsga számláló, a felesleges „Van gyakorlat” lépés és jelenlétkövetés, valamint a dashboard kártyáról a ZH számláló jelvény'
    ]
  },
  {
    version: 'v3.15.2',
    date: '2026. 12. 14.',
    time: '10:30',
    changes: [
      'Félév statisztikái táblázat finomhangolása: a sorok bal és jobb oldala lekerekített szegélyt és oldalsó térközt kapott',
      'Megújult kurzus besorolás tárgyfelvételkor és a tárgyak beállításaiban: a Kötelező / Szabadon választott választás alatt 3 besorolás közül választhatsz — Kollokvium (a korábbi Sima kurzus), Vizsgakurzus és Intenzív heti kurzus (gyakorlati jegyes, aláírási feltételekkel és fix 59,5 pontos megajánlott jegy határral), valamint minden ZH és vizsga tételnél megadható többletpont'
    ]
  },
  {
    version: 'v3.15.1',
    date: '2026. 12. 13.',
    time: '16:03',
    changes: [
      'Kisebb hibajavítások a kinézetben és az értesítésekben'
    ]
  },
  {
    version: 'v3.15.0',
    date: '2026. 12. 12.',
    time: '00:55',
    changes: [
      '„Jobb jegyet kaptál?” opció a tárgyakon belül: amint egy tantárgyból minden ZH vagy vizsga megírásra került, a tárgy adatlapjának tetején megjelenik egy kártya, ahol egyetlen koppintással beállíthatod, ha jobb végleges jegyet kaptál (és bármikor vissza is állíthatod)',
      'Új „Félév statisztikái” külön oldal a féléves dashboardon a korábbi lenyitható csempe helyett: külön görgethető szekciókban jeleníti meg a gyakorlati és előadás jelenléti statisztikákat, a ZH eredményeket és összteljesítést, a legjobb és legrosszabb ZH eredményt, valamint a megajánlott / végleges jegyek eloszlását'
    ]
  },
  {
    version: 'v3.14.18',
    date: '2026. 12. 11.',
    time: '11:07',
    changes: [
      'Kreditindex (KI) eltávolítása: az alkalmazás minden nézetében és az Átlagszámolóban is kizárólag a Korrigált kreditindex (KKI) és a Súlyozott átlag jelenik meg',
      'Egyértelmű magyarázó feliratok minden átlagkártya alatt: mindenhol látható, hogy a Korrigált kreditindexet az ösztöndíjakhoz, a Súlyozott átlagot pedig az átsoroláshoz nézik',
      'Félévfüggő átsorolási kijelzés: őszi (/1) félévben a Súlyozott átlag kártyán és az Átlagszámolóban is megjelenik, minimum mekkora átlag kell még a tavaszi (/2) félévben; tavaszi (/2) félévben pedig az aktuális féléves mellett a 2 féléves tanéves átlag is látható'
    ]
  },
  {
    version: 'v3.14.17',
    date: '2026. 12. 10.',
    time: '15:33',
    changes: [
      'Visszaszámláló mód választó (Esemény elérkezéséig vs. Esemény időtartama): minden visszaszámlálónál beállítható, hogy egy esemény elérkezéséig számoljon vissza, vagy egy adott időszak (pl. vizsgaidőszak) időtartamát és előrehaladását mutassa a kezdetétől a végéig'
    ]
  },
  {
    version: 'v3.14.16',
    date: '2026. 12. 10.',
    time: '07:19',
    changes: [
      'Értesítések szétválasztása: az eredményre váró ZH-k, vizsgák és egyéb tételek többé nem keverednek bele a „Ma esedékes” értesítésbe (sem bezárt alkalmazásnál, sem megnyitott állapotban), hanem különálló értesítésben érkeznek „Eredményre vár” címmel'
    ]
  },
  {
    version: 'v3.14.15',
    date: '2026. 12. 09.',
    time: '16:08',
    changes: [
      'A „Megbuktam☹️” állapot átnevezése „Tárgy nem lett teljesítve” elnevezésre az alkalmazás teljes felületén',
      'A manuális jegybeírásnál és a korábbi félévek importálásánál az 1-es érdemjegy helyett egyértelmű „X” jelölés szerepel',
      'Megújult tantárgykártya-jelvény nem teljesített tárgyaknál: a többi érdemjegyhez hasonlóan egy nagy piros jelvényen egy „X” jelenik meg, alatta a „Nincs teljesítve” felirattal'
    ]
  },
  {
    version: 'v3.14.14',
    date: '2026. 12. 08.',
    time: '19:33',
    changes: [
      'Opcionális lejárati időpont a visszaszámlálóknál: a lejárat ideje (ó:p) mostantól nem kötelező — ha üresen hagyod, az alkalmazás egész napos eseményként kezeli a visszaszámlálót a banneren, a Ma esedékes ablakban, a Naptárban és a külső naptár (.ics / Google Naptár) exportban is'
    ]
  },
  {
    version: 'v3.14.13',
    date: '2026. 12. 08.',
    time: '17:54',
    changes: [
      'Visszaszámlálónként testreszabható értesítések: minden visszaszámlálónál külön ki- és bekapcsolható, hogy küldjön-e értesítést 1 nappal előtte, 1 órával előtte, 15 perccel előtte és 0 perccel (lejáratkor), vagy egyáltalán ne küldjön értesítést'
    ]
  },
  {
    version: 'v3.14.12',
    date: '2026. 12. 08.',
    time: '17:46',
    changes: [
      'Bővített visszaszámláló kapacitás: egyszerre legfeljebb 5 visszaszámláló futhat párhuzamosan (a korábbi 3 helyett)',
      'Opcionális kezdő dátum (és időpont) a visszaszámlálóknál: ha megadod, a haladási sáv a megadott kezdő dátumtól számol vissza; ha üresen hagyod, automatikusan a közzététel időpontjától számol',
      'Csökkenő sorrend a visszaszámlálóknál: a visszaszámlálók mostantól a lejárati időpontjuk szerint csökkenő sorrendben jelennek meg'
    ]
  },
  {
    version: 'v3.14.11',
    date: '2026. 12. 08.',
    time: '17:26',
    changes: [
      'Különálló „Eredményre vár” ablak a féléves dashboardon: ha egy pontozott tételnek (ZH, vizsga, Joker ZH, pluszpont, egyéb) még nincs beírva az eredménye, az esemény napján továbbra is a „Ma esedékes” ablakban szerepel, másnaptól viszont automatikusan átkerül a dedikált „Eredményre vár” ablakba',
      'A napi emlékeztető push értesítések változatlanul minden nap figyelmeztetnek az eredményre váró tételekre egészen addig, amíg be nem írod a pontszámot'
    ]
  },
  {
    version: 'v3.14.10',
    date: '2026. 12. 08.',
    time: '12:18',
    changes: [
      'Vizuális magyarázó grafika a féléves dashboard Kreditindex (KKI) információs (i) ablakában: élőben megjeleníti az aktuális féléves kártyádat (KI, KKI, Súlyozott átlag), és színkódolt jelölésekkel / nyilakkal pontosan elmagyarázza, melyik szám mit jelent és mihez használják (tanulmányi ösztöndíj vs. tanév végi átsorolás)'
    ]
  },
  {
    version: 'v3.14.9',
    date: '2026. 12. 08.',
    time: '12:11',
    changes: [
      'Új magyarázó információs (i) gomb a főoldalon a nagy tanéves súlyozott átlag mellett: koppintásra elmagyarázza a tanév végi átsorolás (önköltséges / államilag támogatott) alapját',
      'Új magyarázó információs (i) gomb a féléves dashboardon a Kreditindex (KKI) kártyánál: koppintásra megjeleníti, hogy a korrigált kreditindexet minden félévben az ösztöndíjhoz nézik'
    ]
  },
  {
    version: 'v3.14.8',
    date: '2026. 12. 08.',
    time: '10:25',
    changes: [
      'Nem mentett módosítások figyelmeztetés a JOKER ZH ablakban is: ha a Joker ZH dátumán, időpontján vagy pontszámán módosítottál és mentés nélkül kattintasz mellé, nyomsz Esc-et, lépsz vissza (mobil vissza gomb) vagy nyomsz Mégse/X gombot, felugró ablak figyelmeztet',
      'A figyelmeztető ablakból egy kattintással elmentheted a módosításokat (időpontot vagy pontszámot), visszaléphetsz szerkeszteni, vagy elvetheted a változtatásokat'
    ]
  },
  {
    version: 'v3.14.7',
    date: '2026. 12. 08.',
    time: '10:16',
    changes: [
      'Nem mentett módosítások figyelmeztetés tételszerkesztésnél: ha egy tétel (ZH, Pluszpont, Egyéb, Vizsga) pontszámán, dátumán, időpontján vagy megnevezésén módosítottál, és mentés nélkül kattintasz mellé, nyomsz Esc-et, lépsz vissza (mobil vissza gomb) vagy nyomsz Mégse/X gombot, egy felugró ablak figyelmeztet',
      'A figyelmeztető ablakból egy kattintással választhatsz a „Módosítások mentése”, „Vissza” vagy „Elvetés és kilépés” opciók közül, így nem vesznek el véletlenül a beírt adatok'
    ]
  },
  {
    version: 'v3.14.6',
    date: '2026. 12. 08.',
    time: '07:05',
    changes: [
      'Reggeli 06:00-s ZH / Vizsga / Joker ZH értesítő: ha a mai napra van ütemezve bármilyen ZH, vizsga vagy Joker ZH, az alkalmazás reggel 06:00-kor (háttér-push és élő emlékeztető segítségével is) külön értesítést küld róla a pontos tárgynevekkel és kezdési időpontokkal',
      'Az új reggeli 06:00-s értesítő megjelenik a Menü → Értesítések és emlékeztetők kártyán is'
    ]
  },
  {
    version: 'v3.14.5',
    date: '2026. 12. 07.',
    time: '14:15',
    changes: [
      'A „Vannak már korábbi féléveid?” felugró kérdés mostantól minden olyan felhasználónál is megjelenik, akinek még egyetlen felvett féléve sincs',
      'Új, nagy kiemelt „Kezdés” gomb a főoldalon üres félévlista esetén, amellyel egyetlen kattintással elindítható az első félév létrehozása vagy a korábbi félévek feltöltése'
    ]
  },
  {
    version: 'v3.14.4',
    date: '2026. 12. 07.',
    time: '14:05',
    changes: [
      'Új belépési lépés szakválasztás után: az újonnan regisztráló / belépő hallgatóktól a szak kiválasztása után egy felugró ablak megkérdezi, hogy vannak-e már korábbi féléveik a BGE-n',
      'Kötelező múltbéli félév- és tárgyfelvétel: „Igen” válasz esetén az alkalmazás azonnal megnyitja a Múltbéli félévek gyors feltöltése (Neptun Excel import) varázslót, amelyet a korábbi félévek és legalább egy tárgy felvétele/importálása után lehet lezárni'
    ]
  },
  {
    version: 'v3.14.3',
    date: '2026. 12. 07.',
    time: '14:00',
    changes: [
      'Új „Teljesített tárgyak” összesítő doboz a féléves dashboard tetején közvetlenül az Aláírások mellett: valós időben mutatja, hány tantárgyad van már teljesen teljesítve a félév összes felvett tárgyából (pl. 4 / 11 tárgy teljesítve)'
    ]
  },
  {
    version: 'v3.14.2',
    date: '2026. 12. 07.',
    time: '13:55',
    changes: [
      'Jegy jelvény „outline” (körvonalas) megjelenés még nem teljesített tárgyaknál: ha már összegyűlt elég pont egy megajánlott jegyhez, de még van hátra meg nem írt ZH, vizsga vagy függőben lévő Joker ZH, a kártya tetején lévő jegy jelvény kitöltés nélkül, színkódolt körvonalas (outline) stílusban jelenik meg',
      'Teljesített tárgyaknál (minden ZH megírva és megajánlott jegy teljesült, sikeres vizsga vagy pontszámítás nélküli tárgynál beírt jegy) a jegy jelvény továbbra is teljes színnel kitöltve látható'
    ]
  },
  {
    version: 'v3.14.1',
    date: '2026. 12. 07.',
    time: '10:15',
    changes: [
      'Teljesített tantárgyak kiemelése a féléves dashboardon: ha egy tárgyból minden ZH megírásra került és teljesült a megajánlott jegy, VAGY a vizsga (vizsgakurzus vagy automatikus vizsga) sikeresen teljesült és jegyet kapott, VAGY egy pontszámítás nélküli tárgynál már be van írva a teljesített érdemjegy (2–5), a tantárgy kártyája zöld körvonalat és egy pipával ellátott „Teljesítve” jelvényt kap a tetején',
      'Megírt ZH-k számláló jelvény a tantárgykártyákon: a részletes és egyszerű nézetben is minden ZH-s tárgy kártyáján azonnal látható, hány ZH lett eddig megírva a teljes számból (pl. ZH: 2/3)'
    ]
  },
  {
    version: 'v3.14.0',
    date: '2026. 12. 07.',
    time: '09:50',
    changes: [
      'Új „Külső naptár szinkronizálás” funkció a Naptár oldalon: szinkronizáld az egyetemi eseményeidet Apple / iOS Naptárral vagy Google Naptárral',
      'Testreszabható eseménytípus-választó: külön ki- és bekapcsolható, mely típusok kerüljenek át a külső naptárba (ZH-k, Gyakorlatok, Előadások, Pluszpontok, Vizsgák, Joker ZH-k, Egyéb tételek, Visszaszámlálók), élő darabszámmal minden kategóriánál',
      'Rugalmas szinkronizálási beállítások: választható időszak (teljes félév, csak jövőbeli események vagy csak a jelenleg nézett hét), alapértelmezett óra-időtartam (45–120 perc) és külső naptári emlékeztető (15 perc – 1 nap)',
      'Duplikáció-védett RFC 5545 (.ics) export Europe/Budapest időzónával iOS Naptárhoz és Google Naptár importáláshoz, valamint 1-kattintásos egyedi Google Naptár hozzáadás eseményenként'
    ]
  },
  {
    version: 'v3.13.0',
    date: '2026. 12. 05.',
    time: '18:15',
    changes: [
      'Új lépésenkénti tárgyfelvétel varázsló (wizard): a tárgyfelvétel megnyitásakor elsőként 2 gomb közül választhatsz („Tallózás a sablonok közül” vagy „Új tárgy felvétele”), az egyedi tárgy létrehozásakor pedig 5 átlátható lépés kísér végig (1. Név és kreditszám, 2. Kötelező vagy szabadon választott / intenzív heti tárgy, 3. Pontszámítás ki/be, 4. Van-e gyakorlat, 5. Tárgyteljesítési feltételek)',
      'Figyelmeztető tájékoztató a sablonból történő tárgyfelvételnél: minden sablonböngészésnél és sablonfelvételnél megjelenik egy figyelmeztető üzenet, hogy a tárgyteljesítési feltételek azóta változhattak (különösen más szakon vagy félévben), ezért érdemes áttekinteni a tantárgyleírást és szükség esetén módosítani a tárgy Beállítások menüjében'
    ]
  },
  {
    version: 'v3.12.0',
    date: '2026. 12. 04.',
    time: '14:41',
    changes: [
      'Új teljes fekete OLED sötét mód a Menü → Megjelenés és nézet → Téma választóban: a Világos és Sötét mód mellett elérhető az OLED mód (#000000 tiszta fekete háttér, kártyák, alsó navigációs kapszula, legördülő menük, köszönő kártya, kreditdobozok és minden ablak), amely maximálisan kihasználja az OLED kijelzők végtelen kontrasztját és energiatakarékosságát'
    ]
  },
  {
    version: 'v3.11.2',
    date: '2026. 12. 03.',
    time: '23:19',
    changes: [
      'Verziókövető dokumentáció bővítése időponttal: mostantól minden új frissítésnél a dátum mellett a kiadás pontos időpontja (ÓÓ:PP) is megjelenik a Verziótörténetben és a főoldali frissítési jelvényen',
      'Admin verziórögzítő űrlap bővítése: új verzió közzétételekor az aktuális dátum mellett az aktuális időpont is automatikusan kitöltődik és szabadon szerkeszthető'
    ]
  },
  {
    version: 'v3.11.1',
    date: '2026. 12. 01.',
    changes: [
      'Hiányzó ZH-pontok egyértelmű kijelzése a dashboard kártyákon: ha egy tantárgyból az összpontszámod már elérte a megajánlott jegy határát (pl. 60 pontot), de a ZH-kból még nem teljesült a ZH-minimum, a kártyán külön kiemelt sor mutatja pontosan hány pont kell még a ZH-kból',
      'Egyszerű nézet és tantárgy részletek („Összesen” doboz) összehangolása: a rendszer nem keveri össze a hiányzó ZH-pontszámot a következő jegy összpontszám-határával, így mindkét érték külön és pontosan látható'
    ]
  },
  {
    version: 'v3.11.0',
    date: '2026. 11. 30.',
    changes: [
      'Új „Naptár” oldal az alsó navigációs sávban: heti naptár nézetben (hétfőtől vasárnapig) átláthatóan megjeleníti az összes dátummal rögzített teendőt, órát és számonkérést',
      'Típusonkénti színkódolás a heti naptárban: külön szín jelöli a Gyakorlatokat (borostyán), az Előadásokat (égkék), a ZH-kat (sárga/arany), a Joker ZH-kat (lila), a Vizsgákat (narancs), a Pluszpontokat (smaragdzöld) és az Egyéb gyűjtő tételeket (rózsaszín/indigó) — élő típus-szűrővel és heti összesítővel',
      'Kattintható eseménykártyák és heti léptetés: válthatsz az előző/következő hetek között, visszaugorhatsz az aktuális hétre, és bármelyik eseményre kattintva azonnal megnyithatod az adott tantárgy megfelelő fülét'
    ]
  },
  {
    version: 'v3.10.0',
    date: '2026. 11. 30.',
    changes: [
      'Teljes alkalmazásszintű teljes képernyős oldalak: a Joker ZH, az Átlagszámoló, az Új tantárgy felvétele / Tantárgy beállításai, a Tételszerkesztő, a Múltbéli félévek feltöltése, az Órarend import, a Faliújság, az App statisztika, a Részletes útmutató, a Verziótörténet és minden egyéb párbeszédablak felugró modális ablak helyett teljes képernyős oldalként jelenik meg',
      'Maximális sebesség és sima működés: bármelyik nézet megnyitásakor a háttérben lévő felület teljesen lecsatolódik (unmount), megszűnik a dupla backdrop-blur rétegződés és a háttérgörgetés-zárolás okozta akadás, bezáráskor pedig automatikusan visszaáll az előző görgetési pozíció'
    ]
  },
  {
    version: 'v3.9.0',
    date: '2026. 11. 30.',
    changes: [
      'Teljes képernyős tantárgy nézet: a féléves dashboardon egy tantárgyra kattintva a tantárgy adatlapja mostantól felugró modális ablak helyett különálló, teljes képernyős oldalként nyílik meg visszalépő gombbal és irányhelyes oldalszintű animációval',
      'Jelentős sebesség- és teljesítményjavulás mobilon és asztali nézetben egyaránt: tantárgynézetben a háttérben lévő dashboard teljesen tehermentesítésre kerül, megszűnik az egymásra rétegzett dupla üveghatás (backdrop-blur) és a háttérgörgetés-zárolás okozta akadás'
    ]
  },
  {
    version: 'v3.8.0',
    date: '2026. 11. 29.',
    changes: [
      'Eredményre váró ZH-k és vizsgák követése a dashboard tetején: ha egy ZH-nak vagy vizsgának van megadva időpont (dátum), az adott napot követően is egészen addig szem előtt marad a „Ma esedékes” ablakban „Eredményre vár” jelzéssel, amíg be nem írod a pontszámát',
      'Azonnali pontrögzítés közvetlenül a dashboardról: amint megérkezett a javítás eredménye, helyben beírhatod és elmentheted a pontszámot, ami után a tétel automatikusan kikerül a várakozó listából'
    ]
  },
  {
    version: 'v3.7.0',
    date: '2026. 11. 29.',
    changes: [
      'Gyakorlati jelenléti mérföldkő pipák a dashboardon: a féléves dashboard tetején lévő lenyíló „Jelenlét és ZH statisztika” panel „Gyakorlatok jelenléte” dobozában minden tantárgy neve mellett azonnal megjelenik a teljesített gyakorlati jelenléti küszöb jelzése',
      'Kék pipa jelenik meg a tárgy neve mellett, ha a rögzített jelenlétek száma elérte az aláíráshoz szükséges gyakorlati minimumot; zöld pipa jelenik meg, ha a megajánlott jegyhez előírt gyakorlati jelenléti minimum is teljesült (ha mindkettő teljesül, a magasabb szintű zöld pipa látható)'
    ]
  },
  {
    version: 'v3.6.0',
    date: '2026. 11. 27.',
    changes: [
      'Vizsga és vizsgakurzus újraírása („Újraírom” gomb): ha egy vizsgakurzus vagy automatikus vizsgaeredmény sikertelen (< 59,5 pont), a tétel mellett megjelenik az „Újraírom” gomb (kizárólag vizsgáknál, ZH-knál nem)',
      'BGE vizsgaszabályzat szerinti maximum 3 vizsgaalkalom (1. vizsga + legfeljebb 2 javítóvizsga): az „Újraírom” gombra kattintva az előző sikertelen eredmény elszürkül és megmarad előzményként, a tárgy pedig azonnal várakozó vizsga módba kerül, felette pedig megjelenik a következő vizsgaalkalom 100 pontos tételsora, ahol újra rögzíthető a dátum és az időpont is',
      'Újraírás visszavonása: amíg az új vizsgaalkalomhoz még nincs beírva pontszám, az „Újraírás visszavonása” gombbal bármikor visszaállítható az előző vizsgaállapot',
      'A 3. sikertelen vizsgaalkalom után az alkalmazás több újraírást nem engedélyez, és a tárgy véglegesen bukott állapotba kerül'
    ]
  },
  {
    version: 'v3.5.0',
    date: '2026. 11. 26.',
    changes: [
      'Interaktív „Automatikus kitöltés” megerősítő felugró sáv az alkalmazás minden táblázatos / soros felületén (Jelenlét fülön a gyakorlatoknál és az előadásoknál, a pontszám tételeknél — ZH-k, Pluszpontok, Egyéb gyűjtők — valamint a múltbéli félévek varázslójában)',
      'Intelligens várakozó működés: ha a felugró ablakban a „Nem” gombra nyomsz, az elrejtőzik és várakozik, majd automatikusan újra felugrik, amint egy újabb sort kitöltesz; ha pedig az „Igen” gombot választod, a felismert minta (lépésköz, időpont, max pontszám) alapján kitölti a többi üres sort és eltűnik'
    ]
  },
  {
    version: 'v3.4.0',
    date: '2026. 11. 26.',
    changes: [
      'Dátum és kezdési időpont megadása Joker ZH-hoz és vizsgához is: a Joker ZH kiválasztásakor és pontbeírásakor megadható az újraírás dátuma és időpontja, valamint a vizsgáknál (mind a vizsgakurzusoknál, mind az automatikus vizsgáknál) is rögzíthető a pontos vizsgaidőpont — mindkettő automatikusan megjelenik a „Ma esedékes” ablakban',
      'Intelligens Excel-szerű sorozatkitöltés (auto-fill) a Jelenlét fülön: ha a gyakorlatoknál vagy az előadásoknál kézzel beírod az első két alkalom dátumát (és opcionálisan időpontját), a rendszer felismeri a két dátum közötti lépésközt (pl. heti 7 nap vagy kétheti 14 nap), és automatikusan kitölti az összes többi üres sort a megfelelő dátumokkal és kezdési időponttal',
      'Automatikus összecsukás a „Ma esedékes” ablakban: amint a mai napra esedékes összes teendőt rögzítetted, az ablak automatikusan becsukódik (és bármikor újra lenyitható, ha visszanéznéd vagy módosítanád)',
      'Félévszintű duplikált sablon-tárgyfelvétel tiltása: a tárgyfelvétel ablak sablonlistája az adott féléven belül ellenőrzi a már felvett tantárgyakat, így ugyanabban a félévben nem engedi kétszer felvenni ugyanazt a tárgyat, de egy másik félévben (pl. tárgyismétlésnél) szabadon felvehető'
    ]
  },
  {
    version: 'v3.3.0',
    date: '2026. 11. 26.',
    changes: [
      'Push értesítések és élő emlékeztető rendszer: értesítést kapsz, ha új közérdekű közlemény kerül fel a Faliújságra (csak az érintett szaknak vagy mindenkinek), valamint emlékeztetőt a ma esedékes óráidról (előadás, gyakorlat), ZH-król, vizsgákról és pluszpontokról',
      'Új „Értesítések és emlékeztetők” kártya a Menü és beállítások oldalon: egyetlen kattintással engedélyezhetők a böngésző / mobil push értesítések (FCM + Service Worker + háttér-ütemezés szinkronizálással) és tesztértesítés is küldhető',
      'Testreszabható emlékeztető időzítések a Menüben: külön beállítható, hogy hány órakor érkezzen értesítés az időpont nélküli napi tételekről (pl. pluszpontok, határidők — alapértelmezetten 08:00), valamint hogy hány perccel korábban figyelmeztessen az időponttal rendelkező órák előtt (alapértelmezetten 20 perccel korábban)'
    ]
  },
  {
    version: 'v3.2.0',
    date: '2026. 11. 26.',
    changes: [
      'Automatikus „Órarend import” felugró gomb a féléves dashboard bal alsó sarkában: automatikusan megjelenik, amint bármelyik tárgynál hiányzik a jelenléti alkalmak dátuma, és eltűnik, amint minden alkalom ki van töltve',
      'Neptun naptár Excel (.xlsx / .xls) órarend-importáló ablak beépített lépésről lépésre útmutatóval (Menü → Naptár → Naptár kezelése → Naptár exportálása → Excel): elemzi az exportált órarendet, kinyeri a kezdési dátumot és időpontot (év, hónap, nap, óra, perc), majd automatikusan párosítja és beírja minden tárgy előadásaihoz és gyakorlataihoz a meglévő jelenlétek megőrzésével',
      'Kezdési időpont (óra:perc) mező hozzáadása a Jelenlét fül gyakorlat és előadás soraihoz, valamint az időpontok megjelenítése és időrendi rendezése a „Ma esedékes” ablakban'
    ]
  },
  {
    version: 'v3.1.0',
    date: '2026. 11. 26.',
    changes: [
      'Új „Ma esedékes” Frosted Glass ablak a féléves dashboard tetején: automatikusan összegyűjti és rendszerezi az adott napra dátummal rögzített összes gyakorlatot, előadást, ZH-t, vizsgát, pluszpontot és egyéni gyűjtő tételt',
      'Azonnali, helyben történő értékadás a napi teendőkhöz: jelenléteknél egyetlen kattintással jelölhető az „Ott voltam” (pipa) vagy „Hiányzás” (X) állapot, ZH-knál, vizsgáknál, pluszpontoknál és egyéb tételeknél pedig közvetlenül beírható és menthető az elért pontszám (Szimulátor és várakozó Joker ZH támogatással)',
      'Élő napi teljesítési számláló („X / Y rögzítve” / „Minden rögzítve”), összecsukható nézet és egykattintásos ugrás bármelyik sorról az adott tantárgy megfelelő fülére'
    ]
  },
  {
    version: 'v3.0.0',
    date: '2026. 11. 23.',
    changes: [
      'Teljes alkalmazásszintű, letisztult Frosted Glass megjelenés: minden kártya, gomb, grafika, ragadós (sticky) felső fejléc, modális ablak és háttérréteg áttetsző, elmosott üveghatást kapott világos és sötét módban egyaránt',
      'Új alsó Frosted Glass navigációs kapszula (Főoldal • Jelenlegi félév • Menü): telefonon és asztali nézetben is mindig látható az oldal alján, rugalmasan csúszó aktív fülkiemeléssel és irányhelyes (slide) nézetváltással',
      'Teljesen új, különálló „Menü és beállítások” oldal: a régi felugró menü helyett átlátható, animált szekciókártyákba rendezve érhető el a Hallgatói profil (egyéni becenévvel és szakváltással), a Megjelenés és nézet (Világos/Sötét, Színes/Monokróm, Egyszerű/Részletes), a Tanulmányi beállítások (Átsorolási küszöb, Képzési kreditek, Szimulátor mód), az Információk & Eszközök és a Kijelentkezés',
      'Dinamikus, napszakhoz igazodó személyes köszönés a főoldalon (Jó reggelt / Szia / Szép estét) a profilban beállított beceneveddel, a felső sávban pedig a Visszajelzés és a Faliújság (csengő) gomb minden nézetben közvetlenül elérhető',
      'Lenyitható „Jelenlét és ZH statisztika” blokk a féléves dashboardon: külön kártyákon láthatók a gyakorlatok és előadások jelenlétei, hiányzásai és hátralévő alkalmai, mellette pedig részletes táblázatos ZH statisztika mutatja a tárgyankénti és ZH-nkénti pontokat és százalékos arányt',
      'Előadás jelenlét adminisztráció minden tárgynál: a Jelenlét fülön külön-külön felületen követhető a gyakorlatokon és az előadásokon való részvétel (az előadásoknál nincs kötelező minimum, így nem veszélyezteti az aláírást)',
      'Új iOS Liquid Glass lebegő gyűjtő kapszula a féléves dashboardon (JOKER ZH, Átlagszámoló, Új tantárgy +) és a főoldalon (Múltbéli félévek feltöltése, Új félév létrehozása), rugalmas nyitás- és becsukásanimációval, valamint élő JOKER ZH kijelzéssel',
      'Alkalmazásszintű fluid animációk minden megnyitáskor, becsukáskor, fül- és oldalváltáskor, valamint új, hullámos „fill-up” effektussal feltöltődő logós betöltőképernyő'
    ]
  },
  {
    version: 'v2.5.5',
    date: '2026. 11. 23.',
    changes: [
      'A féléves dashboard felső sávjából eltávolítva a külön Főoldal (házikó) gomb, mivel ezt már az alsó navigációs sáv Főoldal gombja látja el',
      'A Visszajelzés gomb felkerült a felső sávba, így a főoldalon és a féléves dashboardon is mindig közvetlenül elérhető a csengő gomb mellett'
    ]
  },
  {
    version: 'v2.5.4',
    date: '2026. 11. 23.',
    changes: [
      'Alsó Menü megnyitásakor lágy elmosódott háttér (backdrop-blur) jelenik meg az oldal felett, amelyre koppintva a menü azonnal bezárható',
      'Háttérgörgetés teljes tiltása nyitott alsó Menü esetén (overscroll-behavior: contain + body scroll lock), így a menü aljára görgetve sem mozdul el a háttérben lévő dashboard'
    ]
  },
  {
    version: 'v2.5.3',
    date: '2026. 11. 23.',
    changes: [
      'Mobil vízszintes túlcsordulás (overflow-x: clip) és iOS Safari viewport-szélesedés javítása: a „Jelenlegi félév” nézetre váltáskor az alsó navigációs kapszula és a jobb oldali lebegő gyűjtő gomb többé nem nagyítódik/csúszik ki oldalra, és pontosan ugyanúgy viselkedik, mint a Főoldal gomb'
    ]
  },
  {
    version: 'v2.5.2',
    date: '2026. 11. 23.',
    changes: [
      'A lebegő (floating) gyűjtő gomb és a főoldali „+” gomb kikerült a slide-animált nézetkonténeren kívülre, így valódi, stabil viewport-rögzített (fixed) pozícióban, közvetlenül az alsó navigációs sáv felett helyezkedik el elcsúszás nélkül',
      'Az alsó navigációs sáv gombjai mentesülnek a globális gombnyomás-skálázástól (active:scale), így a nézetek közötti váltás teljesen stabil és sima marad'
    ]
  },
  {
    version: 'v2.5.1',
    date: '2026. 11. 23.',
    changes: [
      'Alsó navigációs sáv „Jelenlegi félév” gombjának villogás-/elcsúszásmentesítése: az aktív gomb-állapot mostantól nem módosítja a méretet/elrendezést váltáskor, és a nézetváltás (slide) nem indítja újra a belső kártya-animációkat',
      'Felső „Menü” gomb eltávolítása a főoldal és a féléves dashboard felső sávjából, mivel a teljes menü az alsó frosted glass navigációs sávban érhető el'
    ]
  },
  {
    version: 'v2.5.0',
    date: '2026. 11. 23.',
    changes: [
      'Új alsó navigációs sáv (Főoldal, Jelenlegi félév, Menü): hosszúkás, frosted glass kapszula kialakítású lebegő sáv az oldal alján, amely telefonon a teljes szélességet lefedi és görgetés közben is mindig látható marad',
      'Fluid slide animáció a nézetek és a menü közötti gyors váltáskor, valamint rugalmas aktív fülkiemelés az alsó navigációs sávban'
    ]
  },
  {
    version: 'v2.4.5',
    date: '2026. 11. 23.',
    changes: [
      'Dinamikus, napszakhoz igazodó személyes köszönés a főoldalon a belépést követően (pl. Jó reggelt / Szia / Szép estét, [Becenév]!), amely a profilban beállított beceneveden szólít'
    ]
  },
  {
    version: 'v2.4.4',
    date: '2026. 11. 23.',
    changes: [
      'Bővített Hallgatói profil a Menüben: megjelenik a bejelentkezett e-mail cím és a Teljes név (Google-fiókból), valamint szabadon beállítható vagy törölhető egyéni becenév is',
      'Az elmentett becenév megjelenik a hallgatói profilban és a felső sávban is, és felhőben szinkronizálódik a fiókodhoz'
    ]
  },
  {
    version: 'v2.4.3',
    date: '2026. 11. 23.',
    changes: [
      'Minden gomb a felső sávban bekerült a menű gomb alá',
      'A Faliújság értesítési csengő gombja már a főoldal felső sávjában is közvetlenül elérhető a Menü gomb mellett',
      'Féléves dashboard felső sáv finomhangolása: külön Főoldal (ház) ikon gomb a gyors visszalépéshez',
      'Jelenlét statisztikák bővítése: a Gyakorlatok és Előadások kártyákon a jelenlétek mellett külön jelvény mutatja a hiányzások és a még hátralévő alkalmak számát is',
      'ZH statisztika táblázat átalakítása: tárgyankénti és ZH-nkénti részletes sorok pontszámokkal és százalékos aránnyal'
    ]
  },
  {
    version: 'v2.4.2',
    date: '2026. 11. 23.',
    changes: [
      'iOS Liquid Glass animáció a dashboard alsó gyűjtő kapszulájához: rugalmas (spring) kibontás, finom üveges fénytörés/blur és lépcsőzetes (staggered) gombmegjelenés nyitáskor és becsukáskor',
      'Minden megnyitásra és becsukásra kiterjedő animáció: modális ablakok, legördülő menük, lenyitható szekciók és gombnyomások sima, fluid átmenettel'
    ]
  },
  {
    version: 'v2.4.1',
    date: '2026. 11. 23.',
    changes: [
      'ZH statisztika táblázat margó és oszlopigazítás: a Pont és Arány oszlopok közelebb kerültek az első oszlophoz, jobb oldali margóval, hogy ne fussanak ki a kártyából / scrollbar alá',
      'Alkalmazásszintű fluid animációk: sima átmenetek gombnyomásra (active press), kártyákra és lenyitható szekciókra (tiszteletben tartva a prefers-reduced-motion beállítást)'
    ]
  },
  {
    version: 'v2.4.0',
    date: '2026. 11. 23.',
    changes: [
      'Lenyitható „Jelenlét és ZH statisztika” blokk a féléves dashboardon (alapértelmezettként becsukva a mobil helytakarékosság érdekében)',
      '3., táblázatos ZH statisztika nézet tárgyankénti és ZH-nkénti pontokkal, valamint a teljes ZH-teljesítés %-os arányával'
    ]
  },
  {
    version: 'v2.3.1',
    date: '2026. 11. 23.',
    changes: [
      'Lenyitható részletes jelenlét statisztika a féléves dashboardon alapértelmezetten becsukott állapotban'
    ]
  },
  {
    version: 'v2.3.0',
    date: '2026. 11. 23.',
    changes: [
      'Előadás jelenlét adminisztráció minden tárgynál: a Jelenlét fülön külön-külön felületen követhető a gyakorlati jelenlét és az előadásokon való részvétel (az előadásoknál nincs kötelező minimum, így nem veszélyezteti az aláírást)',
      'Új lebegő menügomb, ami csoportosítja a gombokat a féléves dashboard jobb alsó sarkában: megnyitásakor előugrik a JOKER ZH, az Átlagszámoló és az Új tantárgy (+) gomb',
      'Frissített Adatvédelmi tájékoztató (GDPR v2.3.0) és 9 lépéses interaktív Bemutató az új funkciókkal'
    ]
  },
 {
 version: 'v2.2.4',
 date: '2026. 11. 20.',
 changes: [
 'App statisztika szakbontás visszamenőleges szinkronizáció: az app statisztika mostantól a már korábban szakot választott hallgatók mentett profilbeállításaiból (preferences) is beolvassa és automatikusan összesíti a szakokat'
 ]
 },
 {
 version: 'v2.2.3',
 date: '2026. 11. 20.',
 changes: [
 'App statisztika mobil elrendezés javítása: a lenyitható „Szakok szerinti bontás” mostantól telefonon és asztali nézetben is közvetlenül a „Regisztráltak” kártya alatt (az élő munkamenet / „Jelenleg aktív” blokk felett) nyílik le',
 'Kötelező szakválasztás és visszamenőleges szinkronizáció: minden felhasználónak egyszer kötelezően ki kell választania a szakját belépéskor (ha még nincs rögzítve), a korábban választott szakok pedig automatikusan rögzítésre kerülnek a profilban, a személyre szabott hirdetményeknél és az app statisztikában'
 ]
 },
 {
 version: 'v2.2.2',
 date: '2026. 11. 20.',
 changes: [
 'Bővített App statisztika: az összes regisztrált felhasználó száma alatt lenyitható nézetben megtekinthető, hogy melyik BGE szakról hány hallgató regisztrált az alkalmazásba'
 ]
 },
 {
 version: 'v2.2.1',
 date: '2026. 11. 20.',
 changes: [
 'JOKER ZH menü finomhangolása: közérthető magyarázó tájékoztató került a ZH-összefoglaló táblázat fölé, amely bemutatja, hogyan választható ki kattintással az újraírandó ZH, és hogyan rögzíthető később az elért eredmény'
 ]
 },
 {
 version: 'v2.2.0',
 date: '2026. 11. 20.',
 changes: [
 'Megújult JOKER ZH menü összefoglaló táblázattal: áttekinthető táblázatban mutatja minden ZH-val rendelkező tárgy 1. ZH, 2. ZH és 3. ZH eredményét (hiányzó eredménynél „?”, nem létező ZH oszlopnál szürke „—”)',
 'Top 3 legalacsonyabb pontszámú ZH automatikus kiemelése a táblázatban (tárgyanként legfeljebb 1 ZH kiemelésével), alatta pedig megjelenik, hány ponttal kell jobbnak lennie a kiemelt ZH-nak a megajánlott jegyhez vagy a következő jobb jegyhez',
 'Kétlépcsős Joker ZH folyamat és élő várakozó jelzés a lebegő gombon: miután kiválasztottad és elmentetted, melyik tárgy melyik ZH-ját írod újra, a JOKER ZH lebegő gomb jelzi, hogy eredményre vár, újranyitáskor pedig közvetlenül a pontszám-beíró párbeszédablak nyílik meg'
 ]
 },
 {
 version: 'v2.1.3',
 date: '2026. 11. 20.',
 changes: [
 'Egyszerűsített megajánlott jegy ponthatár-kijelzés a kártyákon és az „Összesen” rubrikában: két külön szám helyett kizárólag a nagyobbik (ténylegesen szükséges) hiányzó pontszámot mutatja (a ZH-minimum és az összpontszám-hiány közül a nagyobbat)',
 'Aláírás feltételeinek pontosítása: aláírás akkor is jár a megfelelő gyakorlati jelenlét mellett, ha az 1. ZH eredménye legalább 50%-os VAGY az összpontszám eléri az aláírási minimumot (pl. 40 pontot)'
 ]
 },
 {
 version: 'v2.1.2',
 date: '2026. 11. 20.',
 changes: [
 'Neptun Excel import javítása múltbéli féléveknél: ha egy adott tantárgynál üres az érdemjegy / eredmény cella (nincs beírva teljesítés), az alkalmazás mostantól 5-ös helyett automatikusan 1-esként (bukott tárgyként) olvassa be'
 ]
 },
 {
 version: 'v2.1.1',
 date: '2026. 11. 19.',
 changes: [
 'ZH-kból még szükséges pontok kijelzése az „Összesen” pontszám kártyán: minden tárgy részletes nézetében az összpontszám és a megajánlott jegyhez hiányzó pontok mellett egyből látszik, hány ZH pont kell még a megajánlott jegy ZH-minimumához'
 ]
 },
 {
 version: 'v2.1.0',
 date: '2026. 11. 19.',
 changes: [
 'Új Maintenance (karbantartás) mód kapcsoló az admin számára a főoldalon: bekapcsoláskor kizárólag az admin férhet hozzá az alkalmazáshoz, minden más látogató pedig egy egyedi karbantartási grafikát és tájékoztató üzenetet lát',
 'Beépített klasszikus Chrome No-Internet Dino minijáték a karbantartási képernyőn: billentyűzettel (Szóköz / Fel nyíl) vagy érintéssel játszható, élő pontszámmal és rekordmentéssel, amíg tart a frissítés',
 'Automatikus „Oldal frissítése” gomb: amint véget ér a karbantartás és kikapcsolásra kerül a Maintenance mód, a várakozó felhasználóknak azonnal megjelenik a frissítés gomb, amellyel egy kattintással folytathatják az app használatát'
 ]
 },
 {
 version: 'v2.0.3.1',
 date: '2026. 11. 19.',
 changes: [
 'Kötelező szakválasztás bejelentkezés után (új és korábbi felhasználóknak egyaránt): a BGE alapszakjai közül kiválasztott szakod elmentődik a profilodba, megjelenik a jobb felső Menüben, és szakváltás esetén ott bármikor módosítható',
 'Célzott Faliújság közlemények: adminként minden új közleménynél kiválasztható, hogy az csak a Gazdaságinformatikus hallgatóknak vagy szaktól függetlenül minden felhasználónak jelenjen meg',
 'Frissített adatvédelmi tájékoztató (GDPR): átláthatóan rögzíti, hogy a kiválasztott szakadatot sem gyűjti vagy adja tovább a rendszer, kizárólag a személyre szabott funkciók (pl. szakspecifikus hirdetmények) működtetéséhez tárolja biztonságosan'
 ]
 },
 {
 version: 'v2.0.3',
 date: '2026. 11. 19.',
 changes: [
 'Pontszám tételek szerkesztésének és törlésének összevonása: a két külön ceruza és kuka ikon helyett egyetlen szélesebb gomb (ceruza / kuka) nyitja meg a tétel szerkesztőablakát, amelynek alján kétlépcsős megerősítéssel biztonságosan törölhető az adott tétel',
 'Új Faliújság funkció a felső sávban (kis csengő ikon a Menü gomb mellett): az admin által közzétett közérdekű közlemények belépéskor nagy felugró ablakban is megjelennek „Elolvasva / Bezárás” gombbal, később pedig dátummal ellátva bármikor visszanézhetők a faliújságon'
 ]
 },
 {
 version: 'v2.0.2',
 date: '2026. 11. 19.',
 changes: [
 'Adatvédelmi tájékoztató (GDPR) bevezetése: bejelentkezés után minden új és korábbi felhasználónak egyszer el kell fogadnia az adatkezelési tájékoztatót, amely átláthatóan leírja a Firebase-alapú adattárolást és azt, hogy az adatok semmilyen más célra nem kerülnek felhasználásra',
 'Az adatvédelmi tájékoztató bármikor újra megnyitható az oldal alján található „Adatvédelem (GDPR)” gombbal'
 ]
 },
 {
 version: 'v2.0.1',
 date: '2026. 11. 19.',
 changes: [
 'Jelenlét fül görgetésének javítása: a tantárgy részletei ablakban a Jelenlét fülre váltáskor mostantól mindig a lista legtetejéről indul a nézet',
 'Új tárgy felvétele / beállítások szövegezésének pontosítása: a „Pontszámítás kikapcsolása (csak jegy)” kapcsoló helyett az „Intenzív heti kurzus?” opció jelenik meg egyértelmű magyarázattal'
 ]
 },
 {
 version: 'v2.0.0',
 date: '2026. 11. 18.',
 changes: [
 'Publikálás előtti nagy frissítés & mobil nézet finomhangolása: a főoldali „Összes teljesített kredit” kártyán telefonon is minden esetben a kártya jobb felső sarkában jelenik meg a százalékos jelvény (nem csúszik át balra), a kártyák elrendezése és a felső sáv gombjai pedig még letisztultabb mobil megjelenést kaptak',
 'Közvetlenebb, barátságosabb bemutatkozás a Köszöntő ablakban'
 ]
 },
 {
 version: 'v1.37.0',
 date: '2026. 11. 18.',
 changes: [
 'Részletes szürke számláló kártyák a tantárgy Jelenlét fülén: egyetlen pillantással látható az eddigi jelenlétek és hiányzások száma, valamint pontosan hány alkalommal kell még jelen lenni az aláíráshoz és a megajánlott jegyhez'
 ]
 },
 {
 version: 'v1.36.0',
 date: '2026. 11. 18.',
 changes: [
 'Megajánlott jegyhez (és vizsgajegyhez) hiányzó pontok jelzése a tantárgy részletei nézet „Összesen” rubrikájában: a százalékos érték alatt kicsiben azonnal látható, hány pont hiányzik még a megajánlott 2-eshez (vagy a következő jegyhez / már megvan-e)'
 ]
 },
 {
 version: 'v1.35.0',
 date: '2026. 11. 18.',
 changes: [
 'ZH minimum pontszámláló a tantárgy részletei nézetben: a „ZH-k (Zárthelyi dolgozatok)” gyűjtő tetején, az összesített ZH pontszám mellett kicsiben megjelenik, hogy hány ZH pont hiányzik még a megajánlott jegyhez előírt ZH minimumponthoz (vagy hogy a ZH minimum már teljesült)'
 ]
 },
 {
 version: 'v1.34.0',
 date: '2026. 11. 18.',
 changes: [
 'Testreszabható képzési kreditszámok a főoldalon: mostantól külön szerkesztheted a szakon előírt kötelező kreditek és a szabadon választott kreditek számát, amelyek összegéből az alkalmazás automatikusan kiszámolja a teljes diplomakreditszámot (pl. 180 vagy 210 kredit)'
 ]
 },
 {
 version: 'v1.33.0',
 date: '2026. 11. 17.',
 changes: [
 'Összesítő pontszámláló jelvények minden tantárgy gyűjtő szekciójának tetején: a ZH-k (Zárthelyi dolgozatok), a Pluszpontok, valamint az Egyéb számonkérések / Gyűjtők főcíme mellett is azonnal látszik az elért / maximum pontszám és a százalékos teljesítés'
 ]
 },
 {
 version: 'v1.32.0',
 date: '2026. 11. 16.',
 changes: [
 'Sikeres vizsga felülírja a manuálisan vagy korábban beállított „Megbuktam☹️” állapotot: ha egy vizsgás tárgyból a vizsgapontszám eléri az 59,5%-ot (59,5 pontot), a kártya nem lesz kipirosozva a dashboardon, a félévközi ZH-k/pontgyűjtők szürkén maradnak, és a kártya jobb felső sarkába felkerül a nagy „Vizsgajegy” jelvény',
 'Vizsgaeredmény rögzítésekor automatikus bukott-jelölés törlés az adatbázisban is, hogy a kártya állapota mindig összhangban maradjon a vizsgaeredménnyel'
 ]
 },
 {
 version: 'v1.31.0',
 date: '2026. 11. 16.',
 changes: [
 'Vizsgás tárgyak érdemjegyeinek egységesítése: ha egy sima kurzus automatikus vizsgamódba kerül, és a vizsgapontszám eléri az 59,5%-ot (59,5 pontot), a rendszer ugyanúgy „Vizsgajegy: 2” (és 69,5-től 3, 79,5-től 4, 89,5-től 5) minősítést és nagy vizsgajegy jelvényt ad, mint a vizsgakurzusoknál',
 'Konzisztens kártyanézet vizsgás tárgyaknál: vizsgás állapotban a dashboard kártya tetején már nem csak a megajánlott jegynél ugrik be a nagy jegyjelvény, hanem sikeres (≥ 59,5%) vizsgaeredménynél is „Vizsgajegy” felirattal jelenik meg, alatta pedig a vizsga 100 pontos sávjával'
 ]
 },
 {
 version: 'v1.30.0',
 date: '2026. 11. 16.',
 changes: [
 'Aláírás hiányának (39,5 pont / aláírási küszöb alatti félévközi eredmény) pontos kezelése: ha minden ZH eredmény rögzítve lett, de nem érted el az aláírási ponthatárt (pl. 39,5 pontot 40 helyett) vagy elfogytak a hiányzásaid, a tárgy automatikusan „Megbuktam☹️” állapotba vált',
 'Vizsga tételsor elrejtése aláírás nélkül: aláírás hiányában nem jelenik meg a vizsga pontbeíró tételsor, helyette egyértelmű figyelmeztetés jelzi, hogy nincs aláírásod, ezért vizsgázni sem mehetsz el, és a tárgyat egy évvel később újra fel kell venned'
 ]
 },
 {
 version: 'v1.29.0',
 date: '2026. 11. 16.',
 changes: [
 'Mobil parancsikon (PWA) letöltés ikon a felső menüsávban: ha telefonról nyitod meg a webalkalmazást, egyetlen koppintással telepítheted / kirakhatod a főképernyőre (Androidon közvetlen telepítéssel, iOS-en lépésről lépésre útmutatóval)',
 'Kicsi felugró emlékeztető ablak mobilon, amely figyelmeztet a parancsikonként való letöltés lehetőségére',
 'Automatikus elrejtés telepítés után: amint parancsikonként telepítetted vagy főképernyőről nyitod meg az appot, a letöltés ikon és az emlékeztető ablak többé nem jelenik meg'
 ]
 },
 {
 version: 'v1.28.0',
 date: '2026. 11. 16.',
 changes: [
 'Új megajánlott jegy jelvény: ha a pontok alapján megszerzed a megajánlott jegyet, a kártya jobb felső sarkában ugyanúgy nagyban jelenik meg, mint a kézi jegybeírásnál',
 'Jegyhatárok szövegezésének javítása a kártyák alján (pl. 3-ashoz)',
 'Vizsgakurzusoknál a jegyek elnevezése mostantól „Vizsgajegy” a „Megajánlott jegy” helyett'
 ]
 },
 {
 version: 'v1.27.0',
 date: '2026. 11. 16.',
 changes: [
 'Neptun Excel fájl (.xlsx / .xls) automatikus importálása a „Múltbéli félévek feltöltése” varázslóban: egyetlen kattintással beolvassa a tárgyak nevét, kreditszámát, besorolását és a szöveges érdemjegyekből kinyert 1–5-ös számértéket',
 'Beépített Neptun exportálási útmutató ablak: pontos lépésről lépésre leírással, hol találod a Törzslap exportálási gombot a Neptunban'
 ]
 },
 {
 version: 'v1.26.0',
 date: '2026. 11. 16.',
 changes: [
 'Új „Múltbéli félévek feltöltése” gomb a főoldali „+” menüben: a jelenlegi féléved sorszámából és a mai dátumból automatikusan visszaszámolja és csoportosítja a korábbi féléveidet',
 'Félévenkénti gyors tárgy- és jegyrögzítő varázsló: add meg a tárgy nevét, kreditszámát és az 1–5-ös jegyet, az app pedig azonnal pontosan számolja a kreditindexet és a súlyozott átlagot'
 ]
 },
 {
 version: 'v1.25.0',
 date: '2026. 11. 16.',
 changes: [
 'Pontszámítás nélküli (csak jegy alapú) mód: a tárgy beállításaiban kikapcsolható a pontszámítás, és közvetlenül beállítható a megajánlott / végleges jegy (2–5)',
 'Letisztult jegykártya a féléves dashboardon: kikapcsolt pontszámításnál vagy kézi jegy beállításánál a kártyán nem jelenik meg progress bar, csak nagyban a jegy a jobb felső sarokból lenyúlva'
 ]
 },
 {
 version: 'v1.24.0',
 date: '2026. 11. 16.',
 changes: [
 'Valós regisztrált és élő aktív felhasználók számlálása: az App statisztika mostantól az összes valaha belépett egyedi fiókot és az éppen aktív hallgatókat mutatja',
 'Kényelmes ablakkezelés minden párbeszédablakban: az ablakon kívülre kattintás és az Esc billentyű bezárja az aktív ablakot, az Enter pedig jóváhagyja / menti a bevitelt',
 'Tétel hozzáadása és szerkesztése ablak mezősorrendjének cseréje: Elért pont → Max pont → Többletpont sorrendben jelenik meg',
 'Megújult Átlagszámoló (számológép menü): a csúszkák helyett közvetlen, színes jegygombok (1 – piros, 2 – narancs, 3 – citrom, 4 – világoszöld, 5 – zöld) segítik a gyors tervezést',
 'Bővített szakválasztó új tárgy felvételekor: a Gazdaságinformatikus sablonok mellett elérhető a BGE összes többi alapszakának 2026 novemberében rögzített mintatanterve is'
 ]
 },
 {
 version: 'v1.23.0',
 date: '2026. 11. 16.',
 changes: [
 'Új „App statisztika” gomb a felső menüsávban: valós időben megmutatja a regisztrált felhasználók összesített számát, valamint azt, hogy jelenleg hányan használják egyszerre az alkalmazást'
 ]
 },
 {
 version: 'v1.22.0',
 date: '2026. 11. 16.',
 changes: [
 'Szimulátor mód bővítése: bekapcsolt szimulátor módban a tárgyak beállításaiban kézzel kiválasztható egy előre meghatározott végleges jegy (2–5) is, ami az adatbázis módosítása nélkül azonnal frissíti az átlagokat és a kreditindexet',
 'Teljes visszaállítás a szimulátor sávból: a felső sárga sáv „Visszaállítás” gombja mostantól minden szimulált pontszámot és jegyet visszaállít a szimulátor bekapcsolása előtti állapotra, és automatikusan ki is kapcsolja a szimulátor módot',
 'Új lebegő Átlagszámoló gomb a JOKER ZH és a „+” gomb között: megnyit egy külön tervezőfelületet, ahol a félév tárgyaihoz 1–5-ös skálán állítgatva élőben számolhatod a súlyozott átlagot és a kreditindexet'
 ]
 },
 {
 version: 'v1.21.2',
 date: '2026. 11. 16.',
 changes: [
 'Tárgysablonok bővítése: adminként történő sablon-közzétételkor a ZH-k maximum pontszámai is mentésre és betöltésre kerülnek a sablonban (az elért pontok továbbra is üresen maradnak)'
 ]
 },
 {
 version: 'v1.20.1',
 date: '2026. 11. 16.',
 changes: [
 'Mobilos görgetési pozíció javítása: egy adott félév megnyitásakor az oldal mostantól mindig a dashboard legtetejére ugrik'
 ]
 },
 {
 version: 'v1.20.0',
 date: '2026. 11. 14.',
 changes: [
 'Új Rendezés menü a féléves dashboard tetején: A → Z, Z → A, Összesített pontszám (csökkenő / növekvő) és Egyéni sorrend opciókkal',
 'Egyéni tárgyrendező párbeszédablak: a tantárgyak neveit egérrel vagy érintéssel szabadon húzogathatod (vagy nyilakkal léptetheted), és a Mentés gombbal rögzítheted a sorrendet',
 'Intelligens kredit- és gyakorlatkitöltés új tárgy létrehozásakor: a kredit és a gyakorlati mezők alapértelmezetten üresek; 3 kreditnél automatikusan 6 gyakorlat (3 aláírás min., 4 megajánlott min.), 6 kreditnél pedig 12 gyakorlat (6 aláírás min., 9 megajánlott min.) töltődik ki'
 ]
 },
 {
 version: 'v1.19.0',
 date: '2026. 11. 13.',
 changes: [
 'Biztonságos tételszerkesztés: a pontszámokat ezentúl kizárólag a ceruza ikonra kattintva, a felugró szerkesztőablak Mentés gombjával lehet módosítani — a párbeszédablak bezárása (X / Mégse) elveti a változtatásokat, így nem történik véletlen elhalványítás gépelés közben',
 'Automatikus vizsgaállapotnál a félévközi tételek elszürkítése mellett a szerkesztés (ceruza) és törlés (kuka) ikonok élénkek maradnak, jelezve, hogy a tételek továbbra is szerkeszthetők'
 ]
 },
 {
 version: 'v1.18.0',
 date: '2026. 11. 13.',
 changes: [
 'Vizsgakurzus kártya letisztítása: a dashboardon lévő kártyán kizárólag a bekeretezett összpontszám jelenik meg (ZH pontok és pluszpontok nélkül)',
 'Automatikus vizsgaállapot vizuális kiemelése a dashboard kártyákon: ha minden ZH ki van töltve, de nem teljesült a megajánlott jegy, a félévközi pontsáv halvány szürkévé válik, és megjelenik egy kiemelt narancssárgás-barna VIZSGA rubrika a max (100 p) és elért pontszámmal'
 ]
 },
 {
 version: 'v1.17.0',
 date: '2026. 11. 13.',
 changes: [
 'Vizsgakurzus állapotkezelés: üres pontszámnál nem jelenik meg progress jelvény; ha a beírt pontszám eléri a 2-est, kiírja a jegyet, ha viszont a 2-es küszöb alatt van, automatikusan aktiválódik a piros „Megbuktam☹️” mód',
 'Automatikus vizsga mód sima kurzusnál: ha minden ZH ki van töltve, de nem teljesült a ZH minimum vagy a megajánlott ponthatár, a lista tetején megjelenik egy narancssárgás-barna VIZSGA (max 100 p) tétel, a korábbi ZH-k és pluszpontok pedig elhalványulnak',
 'Az új vizsgakurzus és automatikus vizsga szabályok kiemelve a 9 lépéses Bemutatóban is'
 ]
 },
 {
 version: 'v1.16.1',
 date: '2026. 11. 13.',
 changes: [
 'Vizsgakurzus egyszerűsítése: létrehozáskor automatikusan egyetlen „Vizsga” tétel készül 100 max ponttal és üres elért pontszámmal, minden más kategória, gyűjtő és hozzáadó gomb nélkül'
 ]
 },
 {
 version: 'v1.16.0',
 date: '2026. 11. 13.',
 changes: [
 'Új Sima kurzus / Vizsgakurzus választó tárgyfelvételkor: Vizsgakurzus esetén csak a tantárgy nevét és kreditjét kell megadni',
 'Következő megajánlott jegy (2-es, 3-as, 4-es, 5-ös) ponthatárának és a hiányzó pontoknak a folyamatos kijelzése minden tárgykártyán',
 'Új Egyszerű / Részletes kártyanézet kapcsoló a Menüben: Egyszerű módban kompakt kártyák jelennek meg csak a tárgy nevével, kreditjével, besorolásával, az összpontszámmal és az állapottal'
 ]
 },
 {
 version: 'v1.15.0',
 date: '2026. 11. 13.',
 changes: [
 'Automatikus frissítésfigyelő: ha új verzió jelenik meg miközben meg van nyitva vagy a gyorsítótárban van az app, bármilyen aktivitás észlelésekor figyelmeztet és egy kattintással frissíthető az oldal'
 ]
 },
 {
 version: 'v1.14.0',
 date: '2026. 11. 13.',
 changes: [
 'Új „Gazdinfós vagy?” felugró ablak az új felhasználóknak: Igen válasz esetén automatikusan felveszi az aktuális félévet és annak kötelező tárgyait',
 'Féléven belüli új tárgy felvételekor is megkérdezi a rendszer, hogy gazdinfós vagy-e: Igen esetén a sablonok listája és a kézi tárgyfelvétel is elérhető, Nem esetén pedig csak a kézi tárgyfelvétel'
 ]
 },
 {
 version: 'v1.13.0',
 date: '2026. 11. 13.',
 changes: [
 'Nagy forgalomra optimalizált adatkezelés (500–700 egyidejű felhasználóra tervezve): helyi gyorsítótárazás a tárgysablonokhoz és verziólistához, valamint késleltetett (debounced) pontszámmentés',
 'Részletes, 9 lépéses interaktív Bemutató (oktató mód) közvetlen témaválasztóval, lépésről lépésre útmutatókkal és tippekkel'
 ]
 },
 {
 version: 'v1.12.1',
 date: '2026. 11. 13.',
 changes: [
 'Háttérgörgetés teljes tiltása nyitott párbeszédablakoknál: bármelyik ablak megnyitásakor mobilon és gépen is kizárólag az aktív ablak görgethető, a háttérben lévő dashboard nem mozdul el'
 ]
 },
 {
 version: 'v1.12.0',
 date: '2026. 11. 13.',
 changes: [
 'Mobil menü javítása a féléves dashboardon: a Menü lenyíló gomb opciói (Világos/Sötét mód, Színes/Monokróm, Átsorolási küszöb, Szimulátor, Kijelentkezés) mostantól telefonon is hibátlanul kattinthatók',
 'Tágasabb elrendezés minden tantárgy részletes ablakában: a pontszámmezők, százalékok, szerkesztőgombok és a gyakorlati jelenlét („Jelen” / „Hiányzás”) kapcsolói nagyobb helyet és mobilbarát elrendezést kaptak'
 ]
 },
 {
 version: 'v1.11.1',
 date: '2026. 11. 13.',
 changes: [
 'Új „Támogasd munkásságom” Revolut (@cserkeszcsongi) gomb az oldal alján található láblécben'
 ]
 },
 {
 version: 'v1.11.0',
 date: '2026. 11. 13.',
 changes: [
 'Minden szak számára elérhetővé téve: eltávolítva a „Jelenleg csak: Gazdinfósoknak” felirat',
 'Beállítható átsorolási súlyozott átlagküszöb: a főoldalon és a Menüben is szabadon megadható, milyen súlyozott átlag után történik az átsorolás',
 'A tanéves összesítő sáv, a státuszjelvények és a tavaszi félévre szükséges minimum átlag automatikusan a beállított küszöbhöz igazodik'
 ]
 },
 {
 version: 'v1.10.0',
 date: '2026. 11. 13.',
 changes: [
 'Új „Menü” lenyíló gomb a felső sávban: ide kerültek a Világos/Sötét mód, a Színes/Monokróm színpaletta-választó, a Szimulátor mód és a Kijelentkezés',
 'Lebegő (floating) nagy glowing „+” gomb a jobb alsó sarokban (főoldalon új félév, féléven belül új tárgy felvételéhez), felette pedig a lila JOKER ZH gomb',
 'Áttervezett kreditelőrehaladás a főoldalon: felül teljes szélességben zöld 210 kredites kártya, alatta elfelezve szürkéskék Kötelező (186) és Szab. választott (12)',
 'Tanévek sorszámozása zárójelben a súlyozott átlagos tanéves kártyákon (pl. 1. tanév, 2. tanév)'
 ]
 },
 {
 version: 'v1.9.1',
 date: '2026. 11. 13.',
 changes: [
 'Az átsorolási figyelő mostantól a Súlyozott átlagot számolja és figyeli (a bukott tárgyak kizárásával)',
 'A főoldali félévkártyákon a Korrigált kreditindex (KKI) jelenik meg nagy kiemeléssel'
 ]
 },
 {
 version: 'v1.9.0',
 date: '2026. 11. 13.',
 changes: [
 'Félévre csoportosított tárgysablonok és automatikus ZH-elnevezés (1. ZH, 2. ZH, 3. ZH)',
 'Félévek sorszámozása (1–7. félév) zárójelben minden félév neve után',
 'Képzési kreditelőrehaladás és „Megbuktam☹️” gomb a tárgy részletei ablak alján'
 ]
 },
 {
 version: 'v1.8.0',
 date: '2026. 11. 13.',
 changes: [
 'Félévek évszámának és időszakának (Ősz / Tavasz) utólagos módosítása ceruza ikonnal',
 'Aktuális félév automatikus kiemelése és egységes magyar tizedesvessző (,) megjelenítés'
 ]
 },
 {
 version: 'v1.7.0',
 date: '2026. 11. 13.',
 changes: [
 'Intelligens félév-létrehozás kezdési év és Ősz / Tavasz választóval, élő előnézettel'
 ]
 },
 {
 version: 'v1.6.0',
 date: '2026. 11. 13.',
 changes: [
 'Új Köszöntő ablak és közvetlen Visszajelzés küldési lehetőség a láblécben'
 ]
 },
 {
 version: 'v1.4.0',
 date: '2026. 11. 12.',
 changes: [
 'Verziókövető ablak és JOKER ZH funkció a féléves dashboardon'
 ]
 },
 {
 version: 'v1.1.0',
 date: '2026. 11. 12.',
 changes: [
 'Mérföldköves pontszám-sáv, egyéni pontgyűjtők, 10 pontos pluszpont-sapka, gyakorlati jelenlét és „Mi lenne, ha?” szimulátor mód'
 ]
 }
];
