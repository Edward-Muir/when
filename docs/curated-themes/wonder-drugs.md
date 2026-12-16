# The Wonder Drugs theme

A 30-card curated theme on medicines being discovered or first used, from the Ebers Papyrus to the semaglutide approval. This note is why these 30 and not others.

## The scope rule

An event is in only if **it is a medicine or drug being discovered or first used.**

- The moment a drug is isolated, synthesised, first given to a patient, or approved counts, whichever the card names.
- Vaccines and epidemics belong to Plague Years, psychiatric landmarks to Inside the Mind, and operations to Under the Knife. `surgery-local-anesthesia` is the one card shared with Under the Knife, because a local anaesthetic is a drug.

Edges argued by the reconciler, the beats it cut:

- London Pharmacopoeia Is Published: a publication standard, not a drug discovery or first use
- Nitroglycerin Treats Chest Pain: obscure, crowds the 1880s-1900s
- Phenobarbital Is Marketed: weakest fame, crowded early 1910s
- Isoniazid Treats Tuberculosis: obscure; crowds the 1940s-50s
- L-Dopa Treats Parkinson's Disease: obscure
- Tagamet Is Launched: obscure
- Ciclosporin Is Approved: obscure
- Sovaldi Approved for Hepatitis C: obscure

## The 30

| Year | Slug | |
| ---: | --- | --- |
| -1550 | `ebers-papyrus-written` |  |
| 65 | `dioscorides-de-materia-medica` |  |
| 1640 | `cinchona-bark-reaches-europe` | NEW |
| 1763 | `edward-stone-willow-bark` | NEW |
| 1785 | `withering-digitalis` |  |
| 1804 | `morphine-discovered` |  |
| 1820 | `quinine-isolated` | NEW |
| 1832 | `codeine-isolated` | NEW |
| 1847 | `simpson-chloroform-anaesthesia` | foothold · NEW |
| 1860 | `cocaine-isolated` | NEW |
| 1884 | `surgery-local-anesthesia` |  |
| 1897 | `aspirin-invented` | foothold |
| 1901 | `adrenaline-isolated` | NEW |
| 1905 | `novocaine-introduced` | NEW |
| 1910 | `ehrlich-magic-bullet` |  |
| 1922 | `first-insulin-injection` | foothold |
| 1928 | `penicillin-discovered` | foothold |
| 1935 | `first-antibiotic-prontosil` |  |
| 1941 | `penicillin-first-patient` | NEW |
| 1943 | `streptomycin-cures-tb` |  |
| 1948 | `cortisone-first-used` | NEW |
| 1955 | `tylenol-introduced` | foothold · NEW |
| 1960 | `oral-contraceptive-pill` |  |
| 1972 | `artemisinin-isolated` | NEW |
| 1982 | `human-insulin-approved` | NEW |
| 1987 | `mevacor-first-statin` | NEW |
| 1996 | `lipitor-approved` | foothold · NEW |
| 1998 | `viagra-approved` | foothold · NEW |
| 2001 | `gleevec-approved` | NEW |
| 2017 | `semaglutide-approved` | NEW |

Gates (theme-gap): size 30, band 0 9, bins 7/8 (advisory), same-year pairs 0, at most 3 cards in any 10 years (3 in 1897-1905), shared with plagues 2. Re-measure with `npm run theme:gap -- --slugs <the 30 above>`.

## Fact-check flags

The fact-checker marked all 18 new cards ok, with none unsupported. It ran live searches for only two of them (Edward Stone 1763, artemisinin 1972) and judged the other 16 from the spine sources, so a reviewer should spot-check the dates. Dates chosen between conflicting sources: morphine 1804, Salvarsan 1910, aspirin 1897 (synthesis, not market launch), cortisone 1948 (announced 1949).
