#!/usr/bin/env node
/**
 * The ship stage's daily-menu check (ship.md, step 3b): `npm run daily-menu -- --repair`,
 * under scripts/factory/ with the factory's other commands.
 *
 *   node scripts/factory/menu-repair.js
 *
 * A deck's new cards move the catalogue's easiest-quarter line, so a seeded daily theme can
 * fall under the menu's drift floor without changing. This appends a new epoch, starting a
 * month out, only when the latest one has fallen under the floor; otherwise it writes nothing.
 */

require('../daily-theme-menu').repair();
