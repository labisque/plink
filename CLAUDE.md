# Plink: how Claude works on this

A to-do and habit app for one person's iPhone. It is a static web app on GitHub Pages, added to the Home Screen, and works offline. All ticks, runs and marbles are stored on the phone only.

## Changing the list
The person says what they want in plain words. You change `list.enc.json`, and the app picks it up the next time it is opened with internet.

1. Get the key (it starts with `plink-`) from the person's skill or message. It is never written into this repo, which is public. Pass it as `PLINK_KEY`.
2. `node tools/list.mjs show` first, so that you edit an item that is there instead of adding a second one.
3. `add`, `edit` or `rm`, then commit `list.enc.json` with a message that says nothing about its content ("Update list"), and push to `main`. No real task goes into a commit message, a branch name or any other file.

Fields of an item:

| Field | Value |
|---|---|
| `kind` | `build` (a habit to build), `break` (a habit to stop), `once` (a one-off task) |
| `title` | short, in the person's own words and language |
| `tiny` | `build`: a version so small that it is possible on the worst day. Suggest one |
| `days` | `build`: 1 is Monday, 7 is Sunday. Leave out for every day |
| `times` | `build`: times a day, 1 to 30 |
| `since` | `break`: the first clear day, `YYYY-MM-DD` |
| `when` | `once`: a date, `"later"` for no date, or leave out for today |
| `size` | 1 small, 2 normal, 3 huge. The marble has that size |
| `color` | 0 red, 1 orange, 2 yellow, 3 lime, 4 mint, 5 sky, 6 periwinkle, 7 pink. Leave out and the app picks one |

You cannot see ticks. If the person wants advice on how it goes, ask for the text from Settings, "Copy for Claude", and run `adopt` with it. That also takes over items that they added on the phone.

## Changing the app
- `js/physics.js` the marbles' motion, `js/pinball.js` the way of a new marble down the list, `js/marbles.js` the glass shader and the 16 rare marbles, `js/gems.js` the 8 epic and 4 legendary marbles (**spoilers**: the owner wants to find them himself, so never name, describe or show one that he has not found), `js/sound.js` sounds made in code, `js/store.js` data and rules, `js/app.js` the screen, `js/basics.js` the starter list.
- No build step and no libraries. After any change run `node tools/list.mjs pack`, or phones keep the old version.
- Keep what is stored readable: never rename a field of `S` in `store.js` without converting the old one.
- A day ends at 4 in the morning. A run survives one missed day and ends after two in a row. A slip never takes marbles away.
- Finds: a finished habit has a 1 in 20 chance (90% rare, 9% epic, 1% legendary). A finished day always gives one (20% epic; legendary 2%, half a point more after each finished day without one, certain after 30). New ones come before repeats.
- A marble is `{d: day, h: time, i: task id, n: task name, c: color, s: size, k: find, u: 1 after an urge}`. No `i` means that it came from a finished day. Finds get `n` at once, all others when their task is deleted (`drop` in `store.js`), so a story never depends on the list.
- Pasted text is untrusted: it goes through `clean()`, `isDay()` and `goodId()`, never sets a revision, and a backup asks before it replaces anything.
- Every GitHub Pages site of this account shares one origin with Plink. In a normal Safari tab, a script on another of these sites could read Plink's data and key (the Home Screen app keeps its own storage). Host other projects elsewhere, or keep outside scripts out of them.
- A tap on an item is a real tap on `<input type="checkbox" switch>`: that is what gives the haptic tick on iPhone. A click made by script gives none.
