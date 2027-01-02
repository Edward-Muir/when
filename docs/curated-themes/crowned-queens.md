# The Crowned Queens theme

A 30-card curated theme on women who ruled a country in their own right, from a Kushite queen
fighting Rome to the queens of the twentieth century. This note is why these 30 and not others.

## The scope rule

An event is in only if **a woman takes, wins or holds the rule of a country in her own right.**

- **The accession or the decisive act of rule**: a coronation, an inheritance, a seizure of the
  throne, or the war that made a queen's name. Regents who ruled for a king, and consorts, are out.
- **Queens regnant only.** `melisende-crowned-jerusalem` is the edge case: she was crowned beside
  her husband, but the Latin kingdom was hers by inheritance, and she ruled it in her own right.

The boundary with neighbouring themes: English and British queens go to Kings of England, Egypt's
to Pharaohs, Catherine the Great to The Romanovs, and other women's firsts to The First Woman.
`princess-wu-empress` is shared with Chinese Dynasties and The First Woman, and
`irene-sole-ruler-byzantium` with The Caesars.

## The 30

|  Year | Slug                               |                |
| ----: | ---------------------------------- | -------------- |
|   -25 | `amanirenas-kush-war-rome`         | NEW            |
|    40 | `trung-sisters-revolt`             | NEW            |
|   239 | `himiko-envoys-wei-china`          | NEW            |
|   270 | `zenobia-palmyra-rebels`           | foothold · NEW |
|   593 | `empress-suiko-takes-throne`       | NEW            |
|   632 | `seondeok-queen-of-silla`          | NEW            |
|   690 | `princess-wu-empress`              |                |
|   698 | `dihya-defeats-arab-army`          | NEW            |
|   797 | `irene-sole-ruler-byzantium`       | foothold       |
|  1131 | `melisende-crowned-jerusalem`      | NEW            |
|  1184 | `tamar-crowned-king-georgia`       | NEW            |
|  1236 | `razia-sultana-takes-delhi`        | NEW            |
|  1262 | `rudrama-devi-rules-kakatiyas`     | NEW            |
|  1384 | `jadwiga-crowned-king-poland`      | NEW            |
|  1387 | `margaret-rules-denmark-norway`    | NEW            |
|  1474 | `isabella-aragon`                  | foothold       |
|  1542 | `mary-stuart-queen-of-scots`       | foothold · NEW |
|  1555 | `jeanne-dalbret-rules-navarre`     | NEW            |
|  1624 | `nzinga-rules-ndongo`              | NEW            |
|  1650 | `christina-sweden-crowned`         | foothold · NEW |
|  1740 | `maria-theresa-inherits-habsburgs` | foothold · NEW |
|  1777 | `maria-i-queen-of-portugal`        | NEW            |
|  1828 | `ranavalona-i-seizes-madagascar`   | NEW            |
|  1833 | `isabella-ii-queen-of-spain`       | NEW            |
|  1883 | `ranavalona-iii-crowned`           | NEW            |
|  1890 | `wilhelmina-becomes-dutch-queen`   | foothold · NEW |
|  1891 | `liliuokalani-queen-of-hawaii`     | NEW            |
|  1918 | `salote-queen-of-tonga`            | NEW            |
|  1948 | `juliana-becomes-dutch-queen`      | NEW            |
|  1972 | `margrethe-ii-danish-queen`        | NEW            |

27 of the 30 were authored for this theme. `isabella-aragon` is the proclamation of Isabella I as
queen of Castile, despite its slug.

Gates: size **30**, band 0 **18** after the blind grade, bins **6/8** (advisory), same-year pairs
**0**, largest overlap **1** card with any earlier theme (`chinese-dynasties`). A card's band moves
whenever the catalogue around its year does, so re-measure rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

## Deliberate omissions

Cut from the spine during reconciliation: Genmei (710, overlaps `nara-period-begins`), Theodora
(1055), Urraca (1109), the Maid of Norway (1286, never crowned), Joanna I of Naples (1343), Mary of
Hungary (1382, three years from Jadwiga), Hangbe of Dahomey (1716), Ulrika Eleonora (1718) and
Pomare IV (1827, a year from Ranavalona I).

## Known crowding kept on purpose

`theme-gap` flags four pairs inside 8 years: 1384/1387 (Jadwiga and Margaret), 1828/1833
(Ranavalona I and Isabella II), 1883/1890 and 1890/1891 (Ranavalona III, Wilhelmina, Liliuokalani).
They are kept because each side of a pair sits on a different continent and the late nineteenth
century is when queens regnant were most numerous. The 1883-1891 stretch holds exactly 3 cards.

## Fact-check flags still open

- `himiko-envoys-wei-china` (year 239): sources split between 238 and 239 for the embassy that
  Wei recognised. Unsupported either way; kept at 239.
- Zenobia's card year is the 270 invasion of Egypt; her open break with Rome and the declaration
  of empire came in 271-272.
- Only Himiko and Zenobia were searched by the checker; the other 25 new cards rest on the spine's
  sources.
