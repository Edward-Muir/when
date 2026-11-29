# Stage D: schedule merged decks

Finds factory decks that have merged to main but aren't on the calendar yet, picks each one's
date, and runs the publish workflow in **validate** mode only. Scheduling is a workflow
dispatch, never a commit, and **publishing waits for Edward's approval**: this stage prepares the
dispatch and reports it. It runs on `origin/main` and commits nothing to main.

1. `node scripts/factory/next-slot.js --pending` prints the ids of merged decks not yet on
   `/api/themes`. If it prints `[]`, unlock and stop.
2. For **each** id, oldest first. One deck failing never stops the others:
   1. `node scripts/factory/next-slot.js --deck <id>`. It picks the earliest open Monday,
      Wednesday or Friday at least 48 hours before it opens, and writes `factory/dispatch/<id>.json` with
      `dates` filled in, plus a lasting copy (`publish_file` in its output) outside the clone.
   2. `gh workflow run publish-theme.yml -f mode=validate -F theme=@factory/dispatch/<id>.json`
   3. Find the run: `gh run list --workflow publish-theme.yml --limit 1 --json databaseId,status,url`.
      Wait for it: `gh run watch <databaseId>`.
   4. Read the report: `gh run view <databaseId> --log`. The validator prints each check. Note
      whether it passed, and any warning, such as "clustered".
   5. If the only problem is "only N event(s) in the easiest difficulty band", repair the deck
      (below), then go on to the next id. If `gh pr list --head claude/deck-<id>-easy --state open`
      already shows a repair PR, just report its link.
   6. A second pending deck gets the next open date: `next-slot.js` counts the date in every
      other pending deck's lasting copy as taken, whichever run wrote it.
3. Unlock: `ok` when every deck validated or went for repair, `blocked` only when a deck failed
   some other way.
4. Reply with, for each deck, the date, whether validate passed, and the exact command for
   Edward to publish it once he approves:
   `gh workflow run publish-theme.yml -f mode=publish -F theme=@<publish_file>`, with the
   absolute `publish_file` path, plus the theme JSON itself so he can paste it into the Actions
   page instead. For a repaired deck, give the repair PR's link instead.
   Never run `mode=publish` yourself.

The calendar is the record of what is scheduled. No theme note or repo file records the date.

## Repairing a deck that is short of easy cards

Band 0 is the easiest quarter of the whole catalogue, so every deck merged after this one moves
the line, and a finished deck can sink under the publish gate of 5 with nothing in it changing.
Decks are authored on 7 to leave room, but a big landing can still use that up. The fix is a
swap, made here and sent as a PR, so the deck returns to the calendar once Edward merges it:

1. `git checkout -B claude/deck-<id>-easy origin/main`
2. See the deck's bands, and the catalogue's cards on its theme:
   `node scripts/theme-gap.js --slugs <deck.json eventNames, comma-separated>`, and
   `node scripts/theme-gap.js "<a regex for the theme>" --list` (each line shows its band, `b0`
   to `b3`).
3. Swap the fewest cards that bring band 0 back to **7**: take out a `b2` or `b3` card from the
   most crowded stretch of the deck, and put in a `b0` card that genuinely belongs to the theme
   and isn't already in the deck. Keep it at 30 cards. Edit only `eventNames` in
   `factory/decks/<id>/deck.json`; never touch `public/events/`.
4. Re-run the `--slugs` command with `--overlap <id>`. Every gate must pass. If no on-theme swap
   gets there, drop the branch, report the candidates you weighed, and go on to the next id.
5. `git add factory/decks/<id>/deck.json`, then
   `git commit -m "chore(themes): give <Name> back its easy cards"`, then
   `git push origin claude/deck-<id>-easy`, then
   `gh pr create --base main --head claude/deck-<id>-easy --title "chore(themes): give <Name> back its easy cards" --body "<band 0 before and after, and each swap with why it fits the theme>"`.
   Skip the `gh pr create` if `gh pr list --head claude/deck-<id>-easy --state open` already
   shows one.
6. `git checkout --force --detach origin/main` before the next id.

Once the PR merges, the next schedule run validates the deck again by itself.
