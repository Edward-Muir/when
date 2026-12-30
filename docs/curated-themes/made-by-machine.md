# The Made by Machine theme

A 30-card curated theme on engines, machine tools and factory methods, from the Archimedean screw
to the tunnel-boring machines that met under the Channel. This note is why these 30 and not others.

## The scope rule

An event is in only if **it is an engine, a machine tool or a factory method.**

- **Engines**: steam, internal combustion, diesel, turbine, rotary and jet engines.
- **Machine tools**: the lathe, boring machine, steam hammer, numerically controlled mill.
- **Factory methods**: block mills, assembly lines, scientific management, programmable controllers.

Boundary: textile machines go to Dress Code, robots to Automata, steel for skyscrapers to Tallest in
the World.

Edges argued:

- **`al-jazari-mechanical-art`** is in (also in Automata, the one shared card): a machine builder's
  treatise on water-raising devices fits the engine half of the rule.
- **`bessemer-steel-process`** is in as a factory method for making metal, also held by Skyline and
  Material World. One shared card each is under the gate.
- **`goddard-liquid-rocket`** is in as an engine.
- Ten spine beats were cut, mostly fame 1: Hierapolis sawmill, De Re Metallica, Darby's coke
  iron, Evans' flour mill, Davenport's motor, Whitworth's thread, Holt's tractor, float glass,
  Crump's FDM patent and RepRap.

## The 30

|  Year | Slug                                  |       |
| ----: | ------------------------------------- | ----- |
|  -250 | `archimedes-screw-water-lift`         | NEW   |
|    50 | `hero-steam-engine`                   |       |
|  1206 | `al-jazari-mechanical-art`            |       |
|  1450 | `gutenberg-printing-press-built`      | NEW   |
|  1698 | `steam-powered-water-pump`            |       |
|  1712 | `newcomen-steam-engine`               |       |
|  1769 | `steam-engine`                        |       |
|  1774 | `boring-machine`                      |       |
|  1800 | `maudslay-screw-cutting-lathe`        | NEW   |
|  1803 | `portsmouth-block-mills`              | NEW   |
|  1804 | `steam-locomotive`                    |       |
|  1829 | `railway-locomotive-stephenson`       |       |
|  1839 | `steam-hammer`                        |       |
|  1848 | `francis-water-turbine-perfected`     | NEW   |
|  1856 | `bessemer-steel-process`              |       |
|  1860 | `internal-combustion-engine`          |       |
|  1876 | `four-stroke-engine`                  |       |
|  1884 | `steam-turbine`                       |       |
|  1886 | `automobile`                          |       |
|  1893 | `diesel-first-working-engine`         | NEW   |
|  1901 | `olds-curved-dash-assembly-line`      | NEW   |
|  1911 | `taylor-scientific-management`        | NEW   |
|  1913 | `ford-assembly-line`                  |       |
|  1926 | `goddard-liquid-rocket`               |       |
|  1937 | `whittle-jet-engine-first-run`        | NEW   |
|  1952 | `first-numerically-controlled-mill`   | NEW   |
|  1957 | `wankel-rotary-engine-runs`           | NEW   |
|  1968 | `first-programmable-logic-controller` | NEW   |
|  1984 | `stereolithography-3d-printing`       |       |
|  1990 | `eurotunnel-boring`                   |       |

18 reused, 12 new.

Gates: size **30**, band 0 **13**, bins **7/8** (advisory), same-year pairs **0**, bunching 3 in
1800-1804, largest overlap 1 (automata). Nine pairs sit inside the 8-year advisory window (1800 to
1804 is the tightest). Re-measure rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

## Fact-check flags still unsupported

- **`diesel-first-working-engine`** (1893): sources say the 1893 prototype first fired on petrol and
  that test was unsuccessful; the first self-running result is dated 1894 and the first functional
  engine 1897. The "First Working Engine" title and the compression-only description are loose for
  1893. Edward to decide whether to retitle or move the year.
- Nine other new cards were not searched by the fact-checker and rest on its prior knowledge; the
  Francis (1848 vs 1849) and PLC (1968 vs 1969) years are split between sources.
- Evidence windows: Archimedes' screw, Gutenberg and Whittle were judged moments, with no window.
