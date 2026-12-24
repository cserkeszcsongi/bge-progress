import { calcMinAttendanceFromPct } from '../utils/grading';

export const BGE_MAJORS = [
 { id: 'emberi_eroforrasok', label: 'Emberi erőforrások', isGazdinfo: false },
 { id: 'gazdalkodasi_es_menedzsment', label: 'Gazdálkodási és menedzsment (angol nyelven is)', isGazdinfo: false },
 { id: 'gazdasaginformatikus', label: 'Gazdaságinformatikus', isGazdinfo: true },
 { id: 'kereskedelem_es_marketing', label: 'Kereskedelem és marketing (angol nyelven is)', isGazdinfo: false },
 { id: 'kommunikacio_es_mediatudomany', label: 'Kommunikáció- és médiatudomány (angol nyelven is)', isGazdinfo: false },
 { id: 'kozossegszervezes', label: 'Közösségszervezés', isGazdinfo: false },
 { id: 'nemzetkozi_gazdalkodas', label: 'Nemzetközi gazdálkodás (angol nyelven is)', isGazdinfo: false },
 { id: 'nemzetkozi_tanulmanyok', label: 'Nemzetközi tanulmányok', isGazdinfo: false },
 { id: 'penzugy_es_szamvitel', label: 'Pénzügy és számvitel (angol nyelven is)', isGazdinfo: false },
 { id: 'szakoktato', label: 'Szakoktató', isGazdinfo: false },
 { id: 'turizmus_vendeglatas', label: 'Turizmus-vendéglátás (angol nyelven is)', isGazdinfo: false }
];

export const NON_GAZDINFO_CURRICULA = {
 emberi_eroforrasok: {
 1: [
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Tanulás és fejlődés', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Gazdasági matematika', credits: 3 },
 { name: 'Közgazdaságtan alapjai', credits: 3 }
 ],
 2: [
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Szolgáltatásmenedzsment', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Adatgyűjtés és -elemzés', credits: 6 },
 { name: 'Menedzseri közgazdaságtan', credits: 3 }
 ],
 3: [
 { name: 'Szervezeti magatartás', credits: 6 },
 { name: 'Marketing', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 3 }
 ],
 4: [
 { name: 'Toborzási és kiválasztási folyamat tervezése (projekttárgy)', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Üzleti tervezés', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Speciális szakismeret 2', credits: 3 }
 ],
 5: [
 { name: 'Emberierőforrás-tervezés nemzetközi környezetben (projekttárgy)', credits: 6 },
 { name: 'Munkaerőpiaci dinamikák', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Speciális szakismeret 3', credits: 3 }
 ],
 6: [
 { name: 'Munkavállalói élménytervezés (projekttárgy)', credits: 6 },
 { name: 'Szervezetfejlesztés', credits: 6 },
 { name: 'Projektmenedzsment', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Speciális szakismeret 4', credits: 3 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 20 }
 ]
 },
 gazdalkodasi_es_menedzsment: {
 1: [
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Gazdasági matematika', credits: 3 },
 { name: 'Közgazdaságtan alapjai', credits: 3 }
 ],
 2: [
 { name: 'Marketing', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Adatgyűjtés és -elemzés', credits: 6 },
 { name: 'Menedzseri közgazdaságtan', credits: 3 }
 ],
 3: [
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Szervezeti magatartás', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Szolgáltatásmenedzsment', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 3 }
 ],
 4: [
 { name: 'Alkalmazott szolgáltatásmenedzsment (projekttárgy)', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Projektmenedzsment', credits: 6 },
 { name: 'Üzleti tervezés', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Speciális szakismeret 2', credits: 3 }
 ],
 5: [
 { name: 'Alkalmazott projektmenedzsment (projekttárgy)', credits: 6 },
 { name: 'E-business menedzsment', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Speciális szakismeret 3', credits: 3 }
 ],
 6: [
 { name: 'Ügyfélélmény-menedzsment (projekttárgy)', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 4', credits: 3 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 20 }
 ]
 },
 kereskedelem_es_marketing: {
 1: [
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Marketing', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Modern közgazdaságtani alapismeretek', credits: 6 }
 ],
 2: [
 { name: 'Piacelemzés és marketingkutatás', credits: 3 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Üzleti elemzések módszertana', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 }
 ],
 3: [
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Értékesítési projektek alapjai', credits: 3 },
 { name: 'Marketingkommunikáció', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Eladásmenedzsment', credits: 3 }
 ],
 4: [
 { name: 'Fogyasztó- és vásárlóelemzés (projekttárgy)', credits: 6 },
 { name: 'Logisztika-menedzsment', credits: 3 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Döntéselőkészítő kvantitatív módszerek', credits: 3 },
 { name: 'Public Relations', credits: 6 }
 ],
 5: [
 { name: 'Logisztikai tervezés (projekttárgy)', credits: 6 },
 { name: 'Marketingkommunikáció tervezése', credits: 6 },
 { name: 'Nemzetközi piacok és fogyasztók', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Marketing projektek tervezése (projekttárgy)', credits: 6 },
 { name: 'Ellátásilánc-menedzsment', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Kereskedelem és digitalizáció', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 20 }
 ]
 },
 kommunikacio_es_mediatudomany: {
 1: [
 { name: 'Kommunikációelmélet', credits: 6 },
 { name: 'CSR és üzleti etika', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Modern közgazdaságtani alapismeretek', credits: 6 }
 ],
 2: [
 { name: 'Médiagazdaságtan', credits: 3 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Értékesítési projektek alapjai', credits: 3 },
 { name: 'Társadalomstatisztika', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Public Relations', credits: 6 }
 ],
 3: [
 { name: 'Médiarendszerek', credits: 3 },
 { name: 'Kommunikációs készségfejlesztés', credits: 3 },
 { name: 'Adatvizualizáció, adatprezentáció', credits: 3 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Piacelemzés és marketingkutatás', credits: 3 },
 { name: 'Fogyasztói magatartás', credits: 6 }
 ],
 4: [
 { name: 'Digitális kommunikáció (projekttárgy)', credits: 6 },
 { name: 'Kríziskommunikáció', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 5: [
 { name: 'Üzleti kampány tervezése (projekttárgy)', credits: 6 },
 { name: 'Kommunikáció szabályozási környezete', credits: 3 },
 { name: 'Marketingkommunikáció', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 6: [
 { name: 'Kampányok hatékonyságának elemzése (projekttárgy)', credits: 6 },
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 14 }
 ]
 },
 kozossegszervezes: {
 1: [
 { name: 'Interkulturális kapcsolatok', credits: 3 },
 { name: 'Magyar és egyetemes művelődéstörténet', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 }
 ],
 2: [
 { name: 'Közösségi nevelés', credits: 6 },
 { name: 'Lokális társadalomismeret', credits: 3 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 }
 ],
 3: [
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Közművelődési rendszerek', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Élethosszig tartó tanulás', credits: 6 }
 ],
 4: [
 { name: 'Társadalmi felelősségvállalás projekt (projekttárgy)', credits: 6 },
 { name: 'Kultúraközvetítés és menedzsmentje', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Kutatásmódszertani alapismeretek', credits: 3 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Szakmai gyakorlat 1', credits: 3 }
 ],
 5: [
 { name: 'Közösségfejlesztési projekt (projekttárgy)', credits: 6 },
 { name: 'Tanulás és tanítás digitális környezetben', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Kulturális projekt (projekttárgy)', credits: 6 },
 { name: 'Művészetek és kreatív ipar', credits: 3 },
 { name: 'Szakdolgozat-feladat 1', credits: 1 },
 { name: 'Szakdolgozat-feladat 2', credits: 1 },
 { name: 'Szakdolgozat-feladat 3', credits: 1 },
 { name: 'Szakmai gyakorlat 2', credits: 9 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ]
 },
 nemzetkozi_gazdalkodas: {
 1: [
 { name: 'Gazdasági számítások alapjai', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 1', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Üzleti informatika', credits: 6 }
 ],
 2: [
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Gazdaságföldrajz', credits: 3 },
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 2', credits: 3 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Nemzetközi üzleti folyamatok', credits: 3 },
 { name: 'Számvitel alapjai', credits: 6 }
 ],
 3: [
 { name: 'Nemzetközi ügylet- és árkockázat menedzsment', credits: 3 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 }
 ],
 4: [
 { name: 'Nemzetközi fenntarthatósági projekt (projekttárgy)', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 2', credits: 3 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Nemzetközi gazdasági adatok elemzése', credits: 3 }
 ],
 5: [
 { name: 'Nemzetközi tranzakciók kockázatkezelése (projekttárgy)', credits: 6 },
 { name: 'Interkulturális kapcsolatok', credits: 3 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Nemzetközi üzleti szituációk (projekttárgy)', credits: 6 },
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 7: [
 { name: 'Szakmai gyakorlat 1', credits: 30 }
 ],
 8: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat 2', credits: 20 }
 ]
 },
 nemzetkozi_tanulmanyok: {
 1: [
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Gazdaságföldrajz', credits: 3 },
 { name: 'Marketing', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 1', credits: 3 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Egyetemes és európai történelem', credits: 3 }
 ],
 2: [
 { name: 'Európai politikai együttműködés és intézményei', credits: 3 },
 { name: 'Nemzetközi jog', credits: 3 },
 { name: 'Interkulturális kapcsolatok', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'EU hatáskörei, szakpolitikái', credits: 3 }
 ],
 3: [
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Nemzetközi gazdasági adatok elemzése', credits: 3 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 }
 ],
 4: [
 { name: 'Nemzetközi rendezvények szervezése (projekttárgy)', credits: 6 },
 { name: 'Gazdasági és kiberbiztonság', credits: 3 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 2', credits: 3 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 5: [
 { name: 'Nemzetközi együttműködések tervezése (projekttárgy)', credits: 6 },
 { name: 'Gazdaságdiplomácia', credits: 3 },
 { name: 'Geopolitika', credits: 3 },
 { name: 'Nemzetközi üzleti ismeretek', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 6: [
 { name: 'Nemzetközi piacelemzés (projekttárgy)', credits: 6 },
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat', credits: 14 }
 ]
 },
 penzugy_es_szamvitel: {
 1: [
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Üzleti matematika', credits: 3 },
 { name: 'Üzleti kommunikáció', credits: 6 },
 { name: 'Közgazdaságtan 1', credits: 3 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 }
 ],
 2: [
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Adótan', credits: 6 },
 { name: 'Tevékenységek számvitele', credits: 6 },
 { name: 'Közgazdaságtan 2', credits: 3 },
 { name: 'Üzleti statisztika 1', credits: 3 },
 { name: 'Szervezetmenedzsment', credits: 6 }
 ],
 3: [
 { name: 'Vállalati pénzügyek', credits: 6 },
 { name: 'Pénzügyi számvitel', credits: 6 },
 { name: 'Üzleti statisztika 2', credits: 3 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 }
 ],
 4: [
 { name: 'Beszámolókészítés (projekttárgy)', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Vállalkozás és innováció', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv', credits: 3 }
 ],
 5: [
 { name: 'Vállalati pénzügyi elemzések (projekttárgy)', credits: 6 },
 { name: 'Költség- és eredménykontrolling', credits: 6 },
 { name: 'Tevékenységkontrolling', credits: 3 },
 { name: 'Speciális szakismeret 1', credits: 9 }
 ],
 6: [
 { name: 'Komplex elemzés (projekttárgy)', credits: 6 },
 { name: 'Nemzetközi pénzügyi piacok', credits: 6 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Projektmenedzsment alapjai', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 3 }
 ],
 7: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat 2', credits: 20 }
 ]
 },
 szakoktato: {
 1: [
 { name: 'Neveléstan', credits: 6 },
 { name: 'Pszichológia', credits: 3 },
 { name: 'Tanulásmódszertan', credits: 3 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 6 },
 { name: 'Üzleti kommunikáció', credits: 6 }
 ],
 2: [
 { name: 'Csoportpszichológia és személyiségfejlesztés', credits: 3 },
 { name: 'Didaktika és oktatásszervezés a gyakorlatban', credits: 6 },
 { name: 'Digitális eszközök és prezentációs gyakorlat', credits: 3 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Fogyasztói magatartás', credits: 6 },
 { name: 'Marketing', credits: 6 }
 ],
 3: [
 { name: 'Iskolai projekt tervezése (projekttárgy)', credits: 3 },
 { name: 'Élethosszig tartó tanulás', credits: 3 },
 { name: 'Európai uniós ismeretek', credits: 3 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 6 },
 { name: 'Rendezvényszervezés', credits: 6 }
 ],
 4: [
 { name: 'Az oktatás informatikai alapjai', credits: 6 },
 { name: 'Interkulturális kapcsolatok', credits: 6 },
 { name: 'Felzárkóztatás a szakképzésben', credits: 3 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 4 },
 { name: 'Szakképzés', credits: 3 }
 ],
 5: [
 { name: 'Interaktív segédanyag készítése (projekttárgy)', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 6: [
 { name: 'Szakmai gyakorlat oktatásának tervezése (projekttárgy)', credits: 6 },
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Tanítási gyakorlat', credits: 11 }
 ]
 },
 turizmus_vendeglatas: {
 1: [
 { name: 'Gasztronómiai alapismeretek', credits: 3 },
 { name: 'Turizmus-gazdaságtan', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 1', credits: 3 },
 { name: 'Fenntartható és felelős gazdálkodás', credits: 6 },
 { name: 'Közgazdasági alapismeretek', credits: 6 },
 { name: 'Társadalomtudományi adatelemzés 1', credits: 6 }
 ],
 2: [
 { name: 'Szálláshelyi alapismeretek', credits: 3 },
 { name: 'Turisztikai erőforrások és desztinációk', credits: 3 },
 { name: 'Üzleti informatika', credits: 6 },
 { name: 'Számvitel alapjai', credits: 6 },
 { name: 'Társadalomtudományi adatelemzés 2', credits: 3 },
 { name: 'Marketing', credits: 6 }
 ],
 3: [
 { name: 'Vendéglátás alapismeretek', credits: 3 },
 { name: 'Rendezvényszervezés', credits: 6 },
 { name: 'Pénzügyek', credits: 6 },
 { name: 'Tevékenységmenedzsment', credits: 6 },
 { name: 'Üzleti és társadalomtudományi idegen nyelv 2', credits: 3 },
 { name: 'Vállalkozás és innováció', credits: 6 }
 ],
 4: [
 { name: 'Utazási irodai alapismeretek', credits: 3 },
 { name: 'Gazdaságföldrajz', credits: 3 },
 { name: 'Kontrolling', credits: 6 },
 { name: 'Emberierőforrás-menedzsment', credits: 6 },
 { name: 'Kutatásmódszertan', credits: 4 },
 { name: 'Fogyasztói magatartás', credits: 6 }
 ],
 5: [
 { name: 'Turisztikai élménytervezés (projekttárgy)', credits: 6 },
 { name: 'Nemzetközi gazdaságtan', credits: 6 },
 { name: 'Nemzetközi és jogi ismeretek', credits: 6 },
 { name: 'Szervezetmenedzsment', credits: 6 },
 { name: 'Speciális szakismeret 1', credits: 6 }
 ],
 6: [
 { name: 'Turisztikai vállalkozás tervezése (projekttárgy)', credits: 6 },
 { name: 'Turizmusmarketing (projekttárgy)', credits: 6 },
 { name: 'Interkulturális kapcsolatok', credits: 6 },
 { name: 'Kereskedelem és logisztika', credits: 3 },
 { name: 'Speciális szakismeret 2', credits: 6 }
 ],
 7: [
 { name: 'Szakmai gyakorlat 1', credits: 30 }
 ],
 8: [
 { name: 'Szakdolgozat-feladat 1', credits: 2 },
 { name: 'Szakdolgozat-feladat 2', credits: 2 },
 { name: 'Szakdolgozat-feladat 3', credits: 2 },
 { name: 'Szakmai gyakorlat 2', credits: 20 }
 ]
 }
};


export function buildTemplatesForMajor(majorId) {
 const majorCurriculum = NON_GAZDINFO_CURRICULA[majorId];
 if (!majorCurriculum) return [];
 const results = [];

 Object.entries(majorCurriculum).forEach(([semStr, courses]) => {
 const semOrd = Number(semStr);
 courses.forEach((course, idx) => {
 const cred = Number(course.credits) || 0;
 const zhCount = cred === 3 ? 2 : cred === 6 ? 3 : 0;
 const totalClasses = cred === 3 ? 6 : cred === 6 ? 12 : 0;
 const minAttendanceAlairasPct = totalClasses > 0 ? 50 : 0;
 const minAttendanceAlairas = calcMinAttendanceFromPct(totalClasses, minAttendanceAlairasPct);
 const minAttendanceMegajanlottPct = cred === 3 ? 67 : cred === 6 ? 75 : 0;
 const minAttendanceMegajanlott = calcMinAttendanceFromPct(totalClasses, minAttendanceMegajanlottPct);

 const assessments = Array.from({ length: zhCount }, (_, zIdx) => ({
 id: `tpl_zh_${majorId}_${semOrd}_${idx}_${zIdx + 1}`,
 category: 'ZH',
 title: `${zIdx + 1}. ZH`,
 date: '',
 max: null,
 achieved: null,
 bonusPoints: null
 }));

 results.push({
 id: `tpl_${majorId}_${semOrd}_${idx}`,
 majorId,
 isWebScrapedMajor: true,
 sourceSemester: '',
 sourceSemesterOrdinal: semOrd,
 courseKind: 'regular',
 courseType: 'mandatory',
 name: course.name,
 credits: cred,
 alairasMin: 39.5,
 megajanlottMin: 59.5,
 megajanlottMinZH: 50,
 totalClasses,
 minAttendanceAlairas,
 minAttendanceAlairasPct,
 minAttendanceMegajanlott,
 minAttendanceMegajanlottPct,
 attendanceSessions: [],
 hasLectures: true,
 totalLectures: totalClasses,
 lectureAttendanceSessions: [],
 customBuckets: [],
 assessments
 });
 });
 });

 return results;
}
