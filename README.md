# Conquerors of Wraeclast · Castles

A live map of the castle war from the Path of Exile league *Conquerors of Wraeclast*,
built on GGG's public API: `https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast`.

- Civilization-style hex territories, front lines, faction standings
- Castle cards: owner, garrison, strength, neighbours, recorded history
- Timeline: replays the whole recorded war on the map, capture by capture
- Strikes lens: replays the weapon shots that destroyed castles (shown as ruins)
- Chronicle of captures, balance of power over time, top players

## How it works

The API only returns the *current* state, so history is collected by
[`.github/workflows/collect.yml`](.github/workflows/collect.yml): every 5 minutes it fetches the API,
compares it with the previous snapshot and commits the changes to the **`data`** branch:

| File | Contents |
|---|---|
| `latest.json` | latest API response (+ fetch time) |
| `events.jsonl` | every detected change: captures (previous → new owner), flag changes |
| `timeline.jsonl` | castles / commanders per faction for every snapshot |
| `snapshots/YYYY-MM-DD.json` | first full snapshot of each day |
| `events.json`, `timeline.json` | trimmed copies for the web page (all ownership changes and weapon events are kept) |

The page (`web/`) is deployed to GitHub Pages and reads those files directly.

## Run locally

Requires Java 17+, no dependencies:

```
java src/CastleServer.java        # then open http://localhost:8080/
```

The local server polls the API itself and keeps its own history in `data/`.
