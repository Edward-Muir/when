# The Isms theme

A 30-card curated theme on the birth of art movements, from the Gothic choir at Saint-Denis to
Superflat in Tokyo. This note is why these 30 and not others.

## The scope rule

An event is in only if **it is the launch of an art movement**: a founding, a manifesto, the
show that gave a movement its name or its public, or the moment a label was coined.

The boundary is argued against two neighbours. **Gallery Greats** takes single famous paintings,
and **Modern Marvels** takes modern buildings. A card here names the group, the manifesto or the
exhibition that started a movement, never the canvas or the building that came out of it.

Edges argued rather than assumed:

- **`suger-saint-denis-gothic-choir`** is in as the launch of Gothic, though it is a building.
  It is the one architectural card, kept because the choir is the recognised start of a style,
  not a single landmark, and because it opens the timeline.
- **`abstract-expressionism-named-1946`** is the 1946 naming, not the 1943 card already in the
  catalogue, so it is a new card rather than a reuse.
- **`first-impressionist-exhibition`, `dada-movement`, `bauhaus-founded` and
  `surrealist-manifesto`** are reused unchanged: same event, same year.
- **Cut from the spine as not movement launches**: the Florence Baptistery contest, Alberti's
  treatise, Vasari's and the Carracci academies, the French Royal Academy and the Royal Academy
  of Arts (institutions, not movements), the MoMA Cubism and Abstract Art show (an exhibition
  about movements that already existed), and three low-fame beats (Nabis, Abstraction-Création,
  the Times Square Show).

## The 30

|  Year | Slug | Difficulty | |
| ----: | ---- | ---------- | --- |
| 1144 | `suger-saint-denis-gothic-choir` | easy | NEW |
| 1755 | `neoclassicism-winckelmann-greek-ideals` | medium | NEW |
| 1809 | `nazarene-brotherhood-vienna` | medium | NEW |
| 1825 | `hudson-river-school-begins` | medium | NEW |
| 1848 | `pre-raphaelite-brotherhood-formed` | easy | NEW |
| 1855 | `courbet-pavilion-of-realism` | easy | NEW |
| 1861 | `morris-and-co-founded` | easy | NEW |
| 1863 | `salon-des-refuses-opens` | easy | NEW |
| 1867 | `japonisme-paris-exposition` | medium | NEW |
| 1874 | `first-impressionist-exhibition` | medium | reused |
| 1886 | `symbolist-manifesto-moreas` | medium | NEW |
| 1895 | `maison-art-nouveau-bing` | easy | NEW |
| 1897 | `vienna-secession-founded` | easy | NEW |
| 1905 | `fauvism-salon-automne` | easy | NEW |
| 1909 | `futurist-manifesto-marinetti` | easy | NEW |
| 1913 | `armory-show-new-york` | easy | NEW |
| 1916 | `dada-movement` | hard | reused |
| 1919 | `bauhaus-founded` | hard | reused |
| 1924 | `surrealist-manifesto` | medium | reused |
| 1946 | `abstract-expressionism-named-1946` | easy | NEW |
| 1948 | `cobra-group-founded-paris` | medium | NEW |
| 1954 | `gutai-group-founded-japan` | medium | NEW |
| 1956 | `hamilton-just-what-is-it-pop-art` | easy | NEW |
| 1965 | `responsive-eye-op-art-moma` | easy | NEW |
| 1968 | `earthworks-show-land-art` | medium | NEW |
| 1971 | `taki-183-graffiti-newspaper` | easy | NEW |
| 1981 | `new-spirit-in-painting-royal-academy` | easy | NEW |
| 1988 | `freeze-exhibition-yba-london` | easy | NEW |
| 1999 | `stuckism-founded-london` | medium | NEW |
| 2000 | `murakami-superflat-exhibition` | easy | NEW |

26 of the 30 were authored for this theme; 4 reuse existing cards.

Gates: size **30**, band 0 **14** after the blind difficulty grading (7 on the reconciler's
provisional grades; publish needs 5), bins **6/8** (advisory), same-year pairs **0**, at most
**3** cards in any 10 years (1855-1863), shared with any earlier theme **0**. A card's band moves
whenever the catalogue around its year does, so re-measure rather than trust these figures:

```bash
npm run theme:gap -- --slugs <the 30 above, comma-separated>
```

## Known crowding kept on purpose

Eighteen pairs sit inside the 8-year advisory window `theme-gap` flags. The densest stretches
follow the real history: the 1848-1874 run (Pre-Raphaelites, Courbet, Morris, the Salon des
Refusés, Japonisme, Impressionism) and 1905-1924 (Fauvism, Futurism, the Armory Show, Dada,
Bauhaus, Surrealism) are where art movements were launched fastest. The deck has nothing before
1144 and a gap from 1144 to 1755, which the spread gate reports as advisory only.

## Fact-check flags

None unsupported. The fact checker searched only three events (Earthworks, Superflat, the
Hudson River School) and checked the rest against the spine's sources and its own knowledge, so
the PR asks the reviewer to spot-check dates.
