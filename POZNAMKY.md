# Poznámky k projektu Tajný Ježíšek

- **Autor:** Jakub Macek
- **AI nástroj:** Claude Code (desktopová aplikace)
- **AI model:** Claude Opus 5.5 (`claude-opus-5-5`)
- **Počet promptů:** přibližně 3 (při dalších úpravách číslo zvyš tady i v patičce `index.html`)

## Přehled promptů

| č. | Co prompt řešil | Verze |
|----|-----------------|-------|
| 1 | Kompletní zadání aplikace, celé znění je níže | `v1` |
| 2 | Nahrání projektu do veřejného repozitáře na GitHubu | beze změny aplikace |
| 3 | Kontrola celého zadání a úprava počtu promptů | commit po `v1` |

Krátké dotazy, například kde jsou soubory uložené, v počtu nejsou.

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
