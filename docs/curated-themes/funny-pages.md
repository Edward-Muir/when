# The Funny Pages theme

A 30-card curated theme on comics, from a Scottish picture magazine of 1825 to the first Dog Man
book of 2016: newspaper strips, comic books, graphic novels and the heroes who started in them.
This note is why these 30 and not others.

## The scope rule

An event is in only if **it is a comic strip, comic book or comics hero**.

The boundary with the neighbouring themes:

- **Manga** shares a few cards with Cool Japan. Only `one-piece-manga-debut` is here.
- **Animated cartoons** go to Drawn to Life, so no film or television adaptation is in.

Edges argued rather than assumed:

- **`comic-strip-debuts`** is the deck's one reused card. It is the existing First Newspaper
  Comic Strip card of 1895, described as the Yellow Kid popularizing the form, so it is the same
  event in the same year.
- **`glasgow-looking-glass-first-issue`** and **`obadiah-oldbuck-american-edition`** are picture
  stories that are often called the first comic magazine and America's first comic book. The text
  hedges both claims, which are debated.
- **`dennis-the-menace-twin-debuts`** is one card for two unrelated characters, British and
  American, who appeared within days of each other.

Cut from the spine: Funny Folks (1874, early issues may not have been picture-led enough),
Ally Sloper's own paper (1884, a second card on one character), Comic Cuts (1890), Buster Brown
(1902), Gasoline Alley (1918), Dick Tracy (1931), Tex Willer (1948), Doonesbury (1970, a
syndication date with an older campus forerunner) and Ms. Marvel (2014). The reasons are fame and
crowding.

## The 30

| Year | Slug                                |                |
| ---: | ----------------------------------- | -------------- |
| 1825 | `glasgow-looking-glass-first-issue` | NEW            |
| 1842 | `obadiah-oldbuck-american-edition`  | NEW            |
| 1865 | `max-and-moritz-published`          | NEW            |
| 1867 | `ally-sloper-debuts-in-judy`        | NEW            |
| 1895 | `comic-strip-debuts`                |                |
| 1897 | `katzenjammer-kids-debut`           | NEW            |
| 1905 | `little-nemo-in-slumberland-debut`  | NEW            |
| 1907 | `a-mutt-daily-strip-debut`          | NEW            |
| 1913 | `krazy-kat-own-daily-strip`         | NEW            |
| 1920 | `rupert-bear-first-adventure`       | NEW            |
| 1924 | `little-orphan-annie-strip-debut`   | NEW            |
| 1929 | `tintin-debuts-land-of-soviets`     | foothold · NEW |
| 1938 | `superman-debuts-action-comics`     | foothold · NEW |
| 1939 | `batman-debuts-detective-comics`    | foothold · NEW |
| 1941 | `wonder-woman-debuts-all-star`      | foothold · NEW |
| 1950 | `peanuts-strip-debuts`              | foothold · NEW |
| 1951 | `dennis-the-menace-twin-debuts`     | NEW            |
| 1959 | `asterix-debuts-in-pilote`          | foothold · NEW |
| 1961 | `fantastic-four-first-issue`        | foothold · NEW |
| 1962 | `spider-man-debuts-amazing-fantasy` | foothold · NEW |
| 1974 | `wolverine-first-full-appearance`   | NEW            |
| 1978 | `garfield-strip-national-debut`     | NEW            |
| 1985 | `calvin-and-hobbes-debut`           | NEW            |
| 1986 | `watchmen-first-issue`              | NEW            |
| 1992 | `death-of-superman-issue`           | NEW            |
| 1997 | `one-piece-manga-debut`             | NEW            |
| 2000 | `persepolis-first-volume`           | NEW            |
| 2003 | `walking-dead-comic-launches`       | NEW            |
| 2011 | `miles-morales-debut`               | NEW            |
| 2016 | `dog-man-first-graphic-novel`       | NEW            |

29 of the 30 were authored for this theme. The footholds are the reconciler's picks for fame.
theme-gap scores band 0 separately, from the difficulty label and how crowded the timeline is.

Gates: size **30**, band 0 **9**, bins **4/8** (advisory), same-year pairs **0**, bunching **3
in 1905-1913**, shared **0** with any earlier theme. Re-measure rather than trust these:

```bash
node scripts/theme-gap.js --slugs <the 30 above, comma-separated> --include-pending --overlap funny-pages
```

## Dates the fact check could not support

None. The fact check passed 27 of the 29 new cards and corrected two: the Katzenjammer Kids'
first strip had more than the two brothers the description named, and Little Nemo did not reach
Slumberland until the year after the strip began, so the card is now titled for the debut.

## The art

Comic heroes still under protection are not drawn. From `tintin-debuts-land-of-soviets` onward,
each scene shows the reader, the place or an object that stands for the comic (a lifted car for
Superman, a toy tiger and its shadow for Calvin and Hobbes). The earlier strips, up to Little
Orphan Annie, show their characters. Each scene's `qc_warnings` tell the checker which is meant.

## Known crowding kept on purpose

The subject's famous beats sit close together, so 20 neighbouring pairs fall inside theme-gap's
8-year advisory. Two clusters are kept:

- **1938 / 1939 / 1941** (Superman, Batman, Wonder Woman): three footholds that are the shape of
  the superhero boom, and each hero's order is the thing a player may well know.
- **1959 / 1961 / 1962** (Asterix, the Fantastic Four, Spider-Man): a French strip and two Marvel
  debuts, all footholds.
