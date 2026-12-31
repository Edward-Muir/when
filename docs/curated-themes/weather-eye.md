# The Weather Eye theme

A 30-card curated theme on landmarks in understanding and forecasting weather and climate, from
Aristotle's treatise on the sky to the 2021 physics Nobel for climate modelling. This note is why
these 30 and not others.

## The scope rule

An event is in only if **it is a landmark in understanding or forecasting weather and climate**:
an instrument, a theory, a forecasting institution or method, a measurement, or a decisive act of
climate science and its policy.

Weather Eye owns weather and climate science. Extreme events go to Wild Weather, units and scales
to Taking Measure, and protecting wildlife to Back from the Brink.

Edges argued rather than assumed:

- **`franklin-kite-experiment`** is in, and shared with `eureka`. Lightning is atmospheric
  electricity, and the card is one of the best-known weather experiments. It is the only overlap.
- **`first-cloud-seeding`** is in as the first deliberate act of changing weather, a landmark in
  understanding cloud physics.
- **`rio-earth-summit`, `kyoto-protocol` and `paris-climate-agreement`** are in as the policy
  landmarks that followed the science. They sit at the edge of the scope, and three is the
  limit: the Montreal Protocol and later summits were left out.
- **`pascal-vacuum-experiments`** is the Puy-de-Dome barometer experiment of 1648, reused because
  it is the same event in the same year.

## The 30

|  Year | Slug                           |       |
| ----: | ------------------------------ | ----- |
|  -340 | `aristotle-meteorologica`      | NEW   |
|  1643 | `torricelli-barometer`         | reused |
|  1648 | `pascal-vacuum-experiments`    | reused |
|  1686 | `halley-trade-wind-chart`      | NEW   |
|  1735 | `hadley-trade-wind-theory`     | NEW   |
|  1752 | `franklin-kite-experiment`     | reused |
|  1802 | `howard-cloud-names`           | NEW   |
|  1824 | `fourier-greenhouse-effect`    | NEW   |
|  1835 | `coriolis-effect-described`    | NEW   |
|  1837 | `ice-age-theory-proposed`      | reused |
|  1854 | `british-met-office-founded`   | NEW   |
|  1861 | `first-weather-forecast`       | reused |
|  1870 | `us-weather-service-begins`    | NEW   |
|  1896 | `arrhenius-co2-warming`        | NEW   |
|  1922 | `richardson-forecast-factory`  | NEW   |
|  1930 | `first-radiosonde-launch`      | NEW   |
|  1938 | `callendar-co2-warming-link`   | NEW   |
|  1946 | `first-cloud-seeding`          | NEW   |
|  1950 | `eniac-numerical-forecast`     | NEW   |
|  1958 | `keeling-curve-begins`         | NEW   |
|  1960 | `tiros-1-weather-satellite`    | NEW   |
|  1963 | `lorenz-butterfly-effect`      | NEW   |
|  1974 | `cfcs-linked-ozone-loss`       | NEW   |
|  1985 | `first-ozone-hole-discovered`  | reused |
|  1988 | `ipcc-founded`                 | NEW   |
|  1992 | `rio-earth-summit`             | reused |
|  1997 | `kyoto-protocol`               | reused |
|  2006 | `an-inconvenient-truth-film`   | NEW   |
|  2015 | `paris-climate-agreement`      | reused |
|  2021 | `nobel-climate-modelling`      | NEW   |

21 of the 30 were authored for this theme, and 9 were reused from the catalogue.

Gates: size **30**, band 0 **9**, bins **6/8** (advisory), same-year pairs **0**, densest
decade **3** (1958-1963), largest overlap **1** (`eureka`). The bands are re-measured after the
blind difficulty grade. A card's band moves whenever the catalogue around its year does, so
re-measure rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

## Deliberate omissions

Ten spine beats were spared to hold the deck at 30 and keep the modern decades inside the
bunching limit: the 1780 weather network, Tyndall (1859), the 1873 international weather body,
the stratosphere (1902), Bjerknes (1904), Rossby (1939), GOES (1975), the Charney Report (1979),
the hockey stick (1998) and the 2007 IPCC Nobel.

## Still unsupported after the fact check

- **`first-radiosonde-launch` (1930)** is Molchanov's launch of 30 January 1930. Sources
  credit Bureau's French flight of 7 January 1929 as the first radiosonde, so the card's
  description does not say "first" outright. Either date the card 1929 or rename it for
  Molchanov's flight.

The fact check also noted that Aristotle's date is approximate (c. 340 or 334 BCE), that
Halley's map may have followed the 1686 article by a couple of years, and that the Lorenz
"butterfly" name dates to 1972 while the discovery is 1963.
