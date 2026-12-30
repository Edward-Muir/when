# The Other Worlds theme

A 30-card curated theme on spacecraft reaching another world, from the first impact on the Moon
in 1959 to the first private Moon landing in 2024: flybys, orbiters, landers, rovers and sample
returns. This note is why these 30 and not others.

## The scope rule

An event is in only if **it is a spacecraft reaching another world**: a probe that flies past,
orbits, lands on or strikes a planet, moon, asteroid or comet beyond Earth orbit. The Moon
landings count.

Edges, as the theme's boundary sets them:

- **Earth-orbit flights and rockets** go to Lift-Off!, so no launch, orbital flight or rocket
  test is in. `luna-9-launched` is the one reused card with "launched" in its slug; it pictures
  and describes the 1966 soft landing, the same mission in the same year.
- **Planets spotted from the ground** go to Stargazers, and ideas about space to Cosmic Ideas.
- **`hayabusa-asteroid-sample-return`** is in: the capsule came home to Earth, but the card is
  the first asteroid sample, the end of a mission to another world.
- **`dart-asteroid-impact`** is in as a spacecraft striking another world on purpose, the same
  shape as `luna-2-hits-moon`.

## The 30

|  Year | Slug                              |                |
| ----: | --------------------------------- | -------------- |
|  1959 | `luna-2-hits-moon`                | foothold · NEW |
|  1962 | `mariner-2-venus-flyby`           | foothold · NEW |
|  1965 | `mariner-4-mars-flyby`            | NEW            |
|  1966 | `luna-9-launched`                 |                |
|  1968 | `apollo-8-moon-orbit`             | NEW            |
|  1969 | `moon-landing`                    |                |
|  1971 | `mariner-9-mars-orbit`            | NEW            |
|  1972 | `apollo-17-last-moon-mission`     |                |
|  1973 | `pioneer-10-jupiter-flyby`        | NEW            |
|  1976 | `viking-lands-on-mars`            |                |
|  1979 | `voyager-1-jupiter-flyby`         | NEW            |
|  1980 | `voyager-1-saturn-flyby`          | NEW            |
|  1986 | `voyager-2-uranus-flyby`          | NEW            |
|  1989 | `voyager-2-neptune`               |                |
|  1991 | `galileo-gaspra-flyby`            | NEW            |
|  1995 | `galileo-jupiter-arrival`         | NEW            |
|  1997 | `mars-pathfinder-sojourner`       | foothold · NEW |
|  2004 | `spirit-mars-rover`               |                |
|  2005 | `huygens-titan-landing`           | foothold · NEW |
|  2008 | `phoenix-mars-landing`            | NEW            |
|  2010 | `hayabusa-asteroid-sample-return` | NEW            |
|  2012 | `mars-curiosity-landing`          |                |
|  2014 | `philae-comet-landing`            | foothold · NEW |
|  2015 | `new-horizons-pluto`              |                |
|  2016 | `juno-jupiter-orbit`              | NEW            |
|  2019 | `change-4-landing`                |                |
|  2021 | `perseverance-mars-landing`       |                |
|  2022 | `dart-asteroid-impact`            |                |
|  2023 | `chandrayaan-3-moon-landing`      | foothold · NEW |
|  2024 | `odysseus-private-moon-landing`   | foothold · NEW |

11 of the 30 were already in the catalogue and 19 were authored for this theme. No card is
shared with any earlier theme.

Gates: size **30**, band 0 **13**, bins **2/8** (advisory), same-year pairs **0**, bunching **7**
in 1965-1973. A card's band moves whenever the catalogue around its year does, so re-measure
rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

The bins are advisory and low by nature: the whole subject lies between 1959 and 2024, so every
card sits in the last two bins. The cards are close together in time, and `theme-gap` lists many
pairs inside its 8-year window; that is the shape of the subject, not an authoring accident.

## Cuts and spares

- **Venera 7 (1970) and Mariner 10 (1974)** were cut to bring the 1965-74 stretch inside the
  bunching limit.
- **Fame-1 spares** were left out where the deck was already full: Venera 13, Magellan, Lunar
  Prospector, NEAR Shoemaker, Stardust, MESSENGER, InSight and OSIRIS-REx. Galileo at Gaspra and
  Hayabusa were kept to fill sparse stretches.

## Fact-check flags

None unsupported: all 19 new cards checked against a source. One soft spot: sources differ on
how Odysseus came to rest, and the card says only that it tipped onto its side.

## Intro

The popup this theme opens with (rules in [index.md](index.md#theme-intros)). To be written
before the theme is scheduled.
