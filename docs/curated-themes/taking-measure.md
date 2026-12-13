# The Taking Measure theme

A 30-card curated theme on how the world learned to measure things, from a Sumerian bronze
grain vessel to the kilogram's redefinition. This note is why these 30 and not others.

## The scope rule

An event is in only if **it is a unit, scale or standard of measurement**: one being set,
proposed, named, made official or redefined.

The boundary with neighbouring themes: Taking Measure owns units and scales, the Richter scale
included. Clocks, calendars and Greenwich time go to Clockwork, weather instruments to Weather
Eye, maps to Mapmakers.

Edges argued rather than assumed:

- **Rating scales are in.** `hipparchus-star-magnitudes`, `beaufort-wind-scale`,
  `mohs-hardness-scale`, `binet-simon-intelligence-test`, `apgar-score-newborns`,
  `richter-scale-developed` and `fujita-tornado-scale` are each a scale, whatever they measure.
- **`qin-standardization`** is reused: the First Emperor imposing one system of weights and
  measures after unification, in the same year.
- **`apgar-score-newborns`** is reused under a different date convention: the score was presented
  in 1952 and published in 1953.
- **Magna Carta is out.** The only same-year card is the signing of the charter, which is not a
  unit or standard, and a separate measures-clause card would twin it.
- **Egypt's royal cubit is out.** `measuring-rod-ruler` covers Egyptian cubit rods but is dated
  350 years later, so it is not a same-year reuse and a new record would be its twin. The Nippur
  cubit rod shares that card's year and would read as its twin too.
- **Whitworth's screw thread, A4 paper and Pantone** are out as weak on scope: a manufacturing
  standard, a paper format and a commercial colour reference.

## The 30

|  Year | Slug                             |                |
| ----: | -------------------------------- | -------------- |
| -2100 | `ur-nammu-standard-weights`      | foothold · NEW |
|  -726 | `assyrian-bronze-lion-weights`   | foothold · NEW |
|  -221 | `qin-standardization`            |                |
|  -129 | `hipparchus-star-magnitudes`     | foothold · NEW |
|     9 | `wang-mang-bronze-measure`       | NEW            |
|   793 | `charlemagne-new-pound`          | foothold · NEW |
|   959 | `king-edgar-one-measure`         | foothold · NEW |
|  1324 | `inch-three-barleycorns`         | NEW            |
|  1593 | `england-statute-mile`           | NEW            |
|  1724 | `fahrenheit-temperature-scale`   |                |
|  1742 | `celsius-temperature-scale`      |                |
|  1782 | `watt-defines-horsepower`        | foothold · NEW |
|  1795 | `metric-system-france`           |                |
|  1805 | `beaufort-wind-scale`            | NEW            |
|  1812 | `mohs-hardness-scale`            | NEW            |
|  1819 | `clement-defines-calorie`        | foothold · NEW |
|  1824 | `british-imperial-gallon`        | NEW            |
|  1832 | `quetelet-body-mass-formula`     | NEW            |
|  1848 | `kelvin-absolute-scale`          | foothold · NEW |
|  1875 | `metre-convention-signed`        | NEW            |
|  1881 | `volt-and-ohm-made-official`     | foothold · NEW |
|  1905 | `binet-simon-intelligence-test`  |                |
|  1909 | `sorensen-ph-scale`              | NEW            |
|  1928 | `decibel-unit-named`             | foothold · NEW |
|  1935 | `richter-scale-developed`        |                |
|  1952 | `apgar-score-newborns`           |                |
|  1960 | `si-units-named`                 | NEW            |
|  1971 | `fujita-tornado-scale`           | NEW            |
|  1983 | `metre-defined-by-light`         | NEW            |
|  2019 | `kilogram-redefined-by-constant` | foothold · NEW |

23 new, 7 reused.

Gates: size **30**, band 0 **11**, bins **8/8** (advisory), same-year pairs **0**, largest
overlap **1** card with any one theme. A card's band moves whenever the catalogue around its
year does, so re-measure rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

## Other cuts from the spine

Henry VII's bushel, Gunter's chain, Wilkins's universal measure, Rømer's temperature scale,
Scoville's heat rating and the Torino asteroid scale were cut as little-known beats, most of
them in stretches the deck already covers.

## Fact-check flags still unsupported

- **`assyrian-bronze-lion-weights` (-726)**: the Nimrud set is dated to the 8th century BCE and
  names several kings, so -726 is one reign within the span rather than a sourced start.
- **`inch-three-barleycorns` (1324)**: the three-barleycorn wording is supported, but 1324 is a
  popular attribution to Edward II. The statute that carries the rule is of uncertain date
  (estimated 1266 to 1303), and the idea is older.

Also worth a look: `beaufort-wind-scale` is dated 1805, and some sources put the first logbook
entry of the scale in January 1806.
