# emberfall-duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/wendy678876/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/wendy678876/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duels** — an original card game of the Ashen Court. Duel the Cinder Regent:
spend ember to summon creatures from four clans (Ember, Tide, Thorn, Stone) and cast
spells, trade on the board, and burn the Regent's 30 life down before yours runs out.
Guard must be attacked first, Swift creatures strike at once, Drain heals your hero,
and an empty deck means escalating fatigue. The Regent plays to kill: it develops its
court, removes your threats, races when ahead, and takes lethal when it sees it.

Everything is original — names, art direction, text and synthesized sound — and the
game runs offline in a desktop browser from static files, with mouse and keyboard.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in desktop Chrome. Controls: click a glowing card to play it
(or press `1`–`8`), click a green-rimmed creature then its target to attack, `E` or the
End Turn button to pass, `A` to cycle attackers, `F` to strike the enemy hero, `Esc` to
cancel, `M` to mute, `R` for a rematch after the duel.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, unchanged).

Screenshots in `screenshots/` are real renders of the game (title, table, victory,
defeat), taken in headless Chromium from the game's own `?shot=` scenes.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
