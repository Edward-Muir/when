# The Food Tech theme

A 30-card curated theme on how people learned to preserve and mass-produce food, from the first
cheese to cultivated meat. This note is why these 30 and not others.

## The scope rule

An event is in only if **it is a way of preserving or mass-producing food.**

- **Preserving**: canning, condensing, pasteurising, freezing, refrigerated shipping, processed
  and sterilised foods, cartons, vacuum cooking.
- **Mass-producing**: factory foods and the crops and cultures made at scale to feed them, from
  meat extract and shortening to soybeans and lab-grown meat.

The boundary: food from the factory is in. Dishes from the kitchen go to Born in a Kitchen,
sweets to Sweet Tooth, pasteurised drinks to What We Drink, fridges and microwaves to Household
Gadgets.

Edges argued:

- Beet sugar (1801) and the 1747 sugar finding were cut as sweets, closer to Sweet Tooth.
- Aspartame (1981) was cut as a sweetener, weakest on scope.
- Borlaug's wheat breeding (1944) was cut as crop breeding rather than food technology.
- Appert's 1809 canning was folded into the existing canning card at 1810, which names both
  Appert and the tin can.

## The 30

|  Year | Slug                                    |                |
| ----: | --------------------------------------- | -------------- |
| -5500 | `cheese`                                | foothold       |
|  1154 | `sicily-dried-pasta-export`             | NEW            |
|  1795 | `french-food-preservation-prize`        | NEW            |
|  1810 | `canning-food-preservation`             |                |
|  1856 | `borden-condensed-milk-patent`          | NEW            |
|  1862 | `pasteur-pasteurisation-process`        | NEW            |
|  1865 | `liebig-meat-extract-fray-bentos`       | NEW            |
|  1869 | `margarine-invented`                    |                |
|  1876 | `le-frigorifique-refrigerated-ship`     | NEW            |
|  1882 | `dunedin-frozen-mutton-shipment`        | NEW            |
|  1894 | `first-breakfast-cereal`                | foothold       |
|  1897 | `campbell-condensed-soup`               | NEW            |
|  1908 | `ikeda-msg-isolated`                    | NEW            |
|  1911 | `crisco-launched`                       | NEW            |
|  1916 | `kraft-processed-cheese-patent`         | NEW            |
|  1924 | `frozen-food-flash-freezing`            |                |
|  1928 | `sliced-bread-sold`                     |                |
|  1937 | `spam-launched`                         | foothold · NEW |
|  1938 | `nescafe-instant-coffee`                | NEW            |
|  1952 | `tetra-pak-carton`                      | NEW            |
|  1953 | `tv-dinner-launched`                    |                |
|  1958 | `instant-noodles-invented`              |                |
|  1971 | `cup-noodles-launched`                  | foothold · NEW |
|  1974 | `sous-vide-developed`                   | NEW            |
|  1994 | `genetically-modified-crop`             |                |
|  1996 | `roundup-ready-soybeans`                | NEW            |
|  2013 | `lab-grown-burger`                      |                |
|  2016 | `impossible-burger-debut`               | NEW            |
|  2020 | `singapore-cultivated-chicken-approval` | NEW            |
|  2023 | `us-cultivated-meat-approval`           | NEW            |

20 of the 30 were authored for this theme; 10 reuse existing cards.

Gates (measured after the blind difficulty grade): size **30**, band 0 **14**, bins **6/8**
(advisory), same-year pairs **0**, bunching 3 in 1856-1865, shared with any earlier theme **0**.
Re-measure rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

The timeline has two empty stretches, 250 BCE to 1054 and 1502 to 1770, because food
preservation had few dated events then.

## Fact-check flags still unsupported

- `pasteur-pasteurisation-process` (year): the 1862 paper is confirmed, but the wine-heating
  work is dated 1863 and the patent 1865. 1862 is defensible only as the first heating test.
- `liebig-meat-extract-fray-bentos` (year): sources split between 1865 and 1866 for the
  factory opening.
- `le-frigorifique-refrigerated-ship` (description): 1876 is right, but the crossing ran from
  France to Argentina, and the description says the meat shipped "from Argentina". The detail
  prose corrects this.
