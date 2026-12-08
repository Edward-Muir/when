# The Conquistadors theme

A 30-card curated theme on Spain in the Americas, from the line drawn at Tordesillas to the
vaccine ships of Balmis. This note is why these 30 and not others.

## The scope rule

An event is in only if **it is part of the Spanish conquest or colonisation of the Americas.**

The boundary with neighbouring themes: Columbus's crossing belongs to Landfall!, the
civilisations before it to Before Columbus, cities that are still capitals to Capitals Founded,
and silver rushes to Strike It Rich.

The edges, as argued:

- **Resistance and loss are in** where Spanish rule is what is being fought for:
  `mapuche-kill-valdivia-tucapel`, `pueblo-revolt-spanish-expelled`,
  `tupac-amaru-ii-rebellion`, `england-takes-jamaica` and `cartagena-repels-vernon`.
- **Foreign raids on Spanish shipping and towns are out.** `piet-heyn-captures-treasure-fleet`
  and `morgan-sacks-panama-city` are existing cards that are weaker on conquest or colonisation.
- **The independence wars are out.** The theme is the conquest and the colony, not its end, so
  `grito-de-dolores`, `san-martin-crosses-andes`, `mexican-independence`,
  `battle-of-ayacucho`, `grito-de-yara` and `treaty-paris-spain-cedes-colonies` were left out.
- **Also cut:** the posthumous printing of Bernal Díaz's memoir and the British occupation of
  Havana (weak on scope), and the presidio on San Francisco Bay (two other California
  foundations are already in, in the same stretch).

## The 30

| Year | Slug                                 |                |
| ---: | ------------------------------------ | -------------- |
| 1494 | `treaty-tordesillas`                 |                |
| 1503 | `seville-house-of-trade`             | foothold · NEW |
| 1508 | `ponce-de-leon-settles-puerto-rico`  | foothold · NEW |
| 1513 | `balboa-pacific`                     |                |
| 1519 | `cortes-meets-aztecs`                | foothold       |
| 1521 | `fall-of-tenochtitlan`               | foothold       |
| 1524 | `alvarado-invades-guatemala`         | foothold · NEW |
| 1531 | `virgin-of-guadalupe-apparitions`    | foothold · NEW |
| 1532 | `inca-conflict-spanish`              |                |
| 1540 | `coronado-seeks-cities-of-gold`      | foothold · NEW |
| 1541 | `de-soto-mississippi`                |                |
| 1542 | `orellana-descends-amazon`           | foothold · NEW |
| 1550 | `valladolid-debate`                  | foothold · NEW |
| 1553 | `mapuche-kill-valdivia-tucapel`      | foothold · NEW |
| 1561 | `lope-de-aguirre-defies-king`        | foothold · NEW |
| 1565 | `st-augustine-florida-founded`       | NEW            |
| 1572 | `vilcabamba-last-inca-stronghold`    | foothold · NEW |
| 1598 | `onate-colonises-new-mexico`         | NEW            |
| 1615 | `guaman-poma-chronicle`              | NEW            |
| 1655 | `england-takes-jamaica`              | foothold · NEW |
| 1680 | `pueblo-revolt-spanish-expelled`     |                |
| 1697 | `itza-maya-kingdom-falls`            | NEW            |
| 1715 | `treasure-fleet-wrecked-off-florida` | NEW            |
| 1718 | `alamo-founded-as-mission`           | NEW            |
| 1741 | `cartagena-repels-vernon`            | NEW            |
| 1767 | `spain-expels-jesuits-americas`      | NEW            |
| 1769 | `first-california-mission-san-diego` | NEW            |
| 1780 | `tupac-amaru-ii-rebellion`           |                |
| 1781 | `los-angeles-pueblo-founded`         | NEW            |
| 1803 | `balmis-vaccine-expedition`          | foothold · NEW |

22 of the 30 were authored for this theme.

Gates: size **30**, band 0 **14**, bins **3/8** (advisory), same-year pairs **0**, most shared
with one earlier theme **2** (`rise-up`). A card's band moves whenever the catalogue around its
year does, so re-measure rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

## Crowding

The conquest happened fast, so several pairs sit a year or two apart (1531/1532,
1540/1541/1542, 1780/1781). No ten-year stretch holds more than three cards.

## Fact check

All 22 new cards were supported; nothing is left `unsupported`.
