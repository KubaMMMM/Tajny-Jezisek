# Poznámky k projektu Tajný Ježíšek

- **Autor:** Jakub Macek
- **AI nástroj:** Claude Code (desktopová aplikace)
- **AI model:** Claude Opus 5.5 (`claude-opus-5-5`)
- **Počet promptů:** přibližně 4 (bez krátkých dotazů; se všemi zprávami jich bylo 9)

## Přehled promptů

| č. | Co prompt řešil | Verze |
|----|-----------------|-------|
| 1 | Kompletní zadání aplikace, celé znění je níže | `v1` |
| 2 | Nahrání projektu do veřejného repozitáře na GitHubu | beze změny aplikace |
| 3 | Kontrola celého zadání a úprava počtu promptů | commit po `v1` |
| 4 | Destruktivní testy verze `v1` a oprava nalezených chyb | commity po `v1` |

Krátké dotazy a potvrzení, například kde jsou soubory uložené, v počtu nejsou.

## Destruktivní testy verze `v1`

Testy spouštěl Claude Code skriptem v prohlížeči Microsoft Edge bez okna, nad soubory
vyexportovanými z tagu `v1` a otevřenými přes `file://`. Ruční test v jiném prohlížeči
ani se čtečkou obrazovky neproběhl.

### Nalezené chyby

Všechny opravy udělala AI v rámci promptu č. 4, nic se neopravovalo ručně.

| č. | Co se ve `v1` stalo | Oprava |
|----|----------------------|--------|
| 1 | Dlouhé jméno bez mezer rozbilo obrazovku se zabaleným dárkem. Už povolených 30 znaků roztáhlo stránku na mobilu z 375 na 809 px, protože se nadpis ani tlačítko „Jsem …, otevřít“ nezalamovaly. Seznam i kartička byly v pořádku. | Nadpisy, texty a tlačítko se zalamují kdekoli. |
| 2 | Limit 30 znaků odmítl i skutečná jména, např. „Marie Magdaléna Novotná-Svobodová“. Odmítl i 80 znaků a XSS řetězec z testů. Pole navíc tiše ořízlo vložený seznam delší než 300 znaků. | Limit jména je 80 znaků, pole vložený text neořezává. |
| 3 | Jméno složené jen z neviditelného znaku (U+200B) prošlo jako prázdný účastník. Stejným způsobem prošel druhý „Adam“ a „Zoé“ zapsaná jiným kódováním háčků a čárek. | Jména se před kontrolou čistí a převádějí na jednotný zápis. |
| 4 | Při ovládání klávesnicí nebyl po losování, výběru jména ani otevření dárku vidět fokus (přesouval se na nadpis bez obrysu). U jmenovky se jen změnila barva pozadí. | Nadpis má při ovládání klávesnicí obrys, jmenovka tmavý rámeček. |
| 5 | Poškozené `localStorage` stránku neshodilo, ale seznam zmizel bez vysvětlení. Z částečně vadných dat se načetlo i prázdné nebo zdvojené jméno. | Vadné záznamy se přeskočí a zobrazí se česká hláška. |

Při opravě č. 5 vznikla nová chyba: po obnovení stránky se nenačetl ani platný seznam.
Odhalilo ji až opakované spuštění všech testů a před commitem byla opravená.

### Výsledky všech testů

| Test | `v1` | Po opravě |
|------|------|-----------|
| Neřešitelné zadání (A nesmí B ani C) | v pořádku, jasná hláška do 10 ms | v pořádku |
| 15 losování se 3 a 15 se 4 lidmi a jednou výjimkou | v pořádku, 0 neplatných | v pořádku |
| 0, 1 a 2 účastníci, i se zákazem | v pořádku, hláška o nejméně třech lidech | v pořádku |
| Smazání účastníka s výjimkou po losování | v pořádku, aplikace se zeptá, zruší výsledek i výjimku | v pořádku |
| Prázdný vstup a mezery | mezery v pořádku, neviditelný znak prošel (č. 3) | v pořádku |
| Duplicity „Adam“, „adam“, „ Adam “ | v pořádku, neviditelná odchylka prošla (č. 3) | v pořádku |
| Jméno o 80 znacích | **selhalo** (č. 1 a 2) | v pořádku na 1280 i 375 px |
| XSS v seznamu, výjimkách, dárku i na kartičce | nic se nespustilo, ale zadat řetězec nešlo (č. 2) | v pořádku, vypíše se jako text |
| Skloňování 1, 2, 4, 5 | v pořádku | v pořádku |
| Česká abeceda | v pořádku, jména se neřadí a zůstávají v pořadí zadání | beze změny |
| Uplynulé datum | v pořádku, „Ježíšek už tu byl!“ místo záporných čísel | v pořádku |
| Poškozené `localStorage` | bez pádu, ale bez hlášky (č. 5) | v pořádku |
| Ovládání klávesnicí | vše ovladatelné, fokus místy neviditelný (č. 4) | v pořádku |
| Šířka 375 px | **selhalo** jen s dlouhým jménem (č. 1) | v pořádku |
| Omezení pohybu | v pořádku, sníh stojí a animace se vypnou | v pořádku |
| Kontrast a diakritika | v pořádku, vypočtený kontrast nejméně 4,6 : 1 | v pořádku |
| Kopírování přes `file://` a konzole | v pořádku, aplikace nehlásí žádnou chybu | v pořádku |

## První prompt

```text
Tajný Ježíšek – vánoční aplikace s AI
Výstup: Funkční a vizuálně dotažená jednostránková aplikace pro losování vánočních dárků (`index.html`, případně `style.css` a `script.js`) a krátký soubor `POZNAMKY.md`.
Cílem je vytvořit pomocí libovolného AI nástroje co nejhezčí a plně funkční web podle jednotného funkčního zadání. Vzhled stránky je zcela na vás – důležité je, aby výsledná aplikace běžela lokálně přímo z disku, byla celá v češtině a splňovala všechny body níže.
Hotovo 0 z 10
 
Co má aplikace umět

* Hlavička s názvem akce a živým odpočtem do 24. 12. 2026 v 18:00 (dny, hodiny, minuty, sekundy).
* Správa účastníků s možností přidat i odebrat jméno a průběžným ukládáním seznamu do prohlížeče (`localStorage`).
* Nastavení výjimek, tedy zakázaných dvojic, kdo nesmí vylosovat koho (včetně možnosti výjimku smazat a uložení do `localStorage`).
* Losování dvojic tak, aby nikdo nevylosoval sám sebe ani zakázanou osobu, a každý dostal dárek právě od jednoho člověka.
* Bezpečné odhalení po jednom účastníkovi – výběr vlastního jména, zobrazení výsledku na samostatné dárkové kartičce (s možností zkopírovat krátký vzkaz) a skrytí výsledku pro dalšího člověka.
* Krátká sekce s pravidly výměny dárků (alespoň dva až tři přehledné odstavce textu).
* Patička se jménem autora, rokem 2026, názvem použitého AI nástroje či modelu a přibližným počtem promptů.

Práce s AI a verzování v Gitu

* Do souboru `POZNAMKY.md` zkopírujte svůj první prompt, uveďte použitý AI model a zapisujte si počet promptů.
* Založte ve složce projektu Git repozitář (`git init`), vytvořte commit první funkční verze včetně `POZNAMKY.md` a označte jej tagem `v1`.
Např. `git add .`, `git commit -m "První funkční verze"` a `git tag v1`. Další úpravy už ukládejte do nových commitů, aby první verze zůstala zachovaná v historii.
* Kontrola: stránka se otevře přímo z disku bez chyb v konzoli (F12), celá aplikace je v češtině (včetně `lang="cs"`, odpočtu a hlášek) a v Gitu máte čistý pracovní strom s commitnutou verzí označenou tagem `v1` (ověřte přes `git status` a `git tag`).

Zakázané věci

* Externí frameworky a knihovny z CDN (Tailwind, Bootstrap, React, jQuery, GSAP, Three.js apod.) – povoleno je pouze čisté HTML, CSS a vanilla JavaScript.
* Externí obrázky a odkazy na fotobanky (veškerou grafiku a ikony řešte přes CSS, inline SVG nebo emoji).
* Build nástroje (`npm`, SASS, Vite) a `type="module"` – projekt musí fungovat přímo přes `file://` bez lokálního serveru.
* Zvuk a automatické přehrávání hudby či koled.
* Nefunkční tlačítka a dekorativní atrapy (každý ovládací prvek na stránce musí reálně pracovat).
* Stahování hotových projektů z GitHubu, CodePenu a podobných zdrojů.
```
