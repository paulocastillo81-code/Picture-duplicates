# MacCleanup

A one-click system check & cleanup tool for macOS. Reports on disk space, memory,
battery health, pending updates, and login items, then clears out Trash, caches,
old logs, and stale installers.

## One-click use

1. Download/clone this repo onto your Mac.
2. In Finder, double-click **`MacCleanup.command`**.
   - The first time, if Gatekeeper blocks it: right-click the file → **Open** → **Open**.
3. A Terminal window opens, runs the checks, cleans up automatically (no prompts),
   and prints a summary of space freed. Press Return to close the window.

The one-click run only touches safe, easily-regenerated data: Trash, `~/Library/Caches`,
log files older than 7 days, `brew cleanup`, and installers (`.dmg`/`.pkg`) older than
30 days in `~/Downloads`. It never touches your Photos, Documents, Desktop, or iCloud data.

## Command-line use

For more control, run the script directly from Terminal:

```bash
cd MacCleanup
./mac-cleanup.sh --dry-run   # report only, changes nothing — good first run
./mac-cleanup.sh             # report + cleanup, asks before each step
./mac-cleanup.sh --yes       # report + cleanup, no prompts
./mac-cleanup.sh --deep      # also offers Xcode DerivedData, Simulator caches,
                              # Docker prune, npm/pip caches (combine with --yes)
```

Every run writes a timestamped log to `~/Library/Logs/MacCleanup/`.

## What it checks

- Disk space and drive SMART status
- Free/reclaimable memory and load average
- Battery cycle count and condition
- Pending macOS software updates
- Login (startup) items
- Outdated Homebrew packages
- Size of the largest known cache/support directories

## What it can clean

| Always available | `--deep` only |
|---|---|
| Trash | Xcode DerivedData |
| `~/Library/Caches` | iOS Simulator caches/unavailable devices |
| Logs older than 7 days | `docker system prune -f` |
| `brew cleanup -s` | `npm cache clean --force` |
| Old installers in `~/Downloads` | `pip3 cache purge` |

Nothing outside these listed locations is ever touched, and every deletion is logged.
