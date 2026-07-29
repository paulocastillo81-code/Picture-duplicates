#!/usr/bin/env bash
#
# MacCleanup — one-click system check & cleanup for macOS.
#
# Usage:
#   ./mac-cleanup.sh              Report + safe cleanup, asking before each step
#   ./mac-cleanup.sh --yes        Report + safe cleanup, no prompts (what MacCleanup.command runs)
#   ./mac-cleanup.sh --dry-run    Report only, changes nothing
#   ./mac-cleanup.sh --deep       Also offer Xcode/Docker/dev-tool caches (bigger, slower to rebuild)
#   ./mac-cleanup.sh --help       Show this help
#
# Combine flags, e.g. `./mac-cleanup.sh --deep --yes` for a full unattended deep clean.

set -uo pipefail

DRY_RUN=0
ASSUME_YES=0
DEEP=0

for arg in "$@"; do
  case "$arg" in
    -n|--dry-run) DRY_RUN=1 ;;
    -y|--yes) ASSUME_YES=1 ;;
    --deep) DEEP=1 ;;
    -h|--help)
      sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (see --help)" >&2
      exit 1
      ;;
  esac
done

if [[ "$(uname)" != "Darwin" ]]; then
  echo "MacCleanup is macOS-only." >&2
  exit 1
fi

BOLD=$'\033[1m'; DIM=$'\033[2m'; GREEN=$'\033[32m'; YELLOW=$'\033[33m'; RED=$'\033[31m'; RESET=$'\033[0m'

LOG_DIR="$HOME/Library/Logs/MacCleanup"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/cleanup-$(date +%Y%m%d-%H%M%S).log"
FREED_KB=0

log() { echo "$*" | tee -a "$LOG_FILE"; }
section() { echo; log "${BOLD}== $* ==${RESET}"; }
info() { log "  $*"; }
ok() { log "  ${GREEN}✓${RESET} $*"; }
warn() { log "  ${YELLOW}!${RESET} $*"; }

confirm() {
  local prompt="$1"
  if [[ $ASSUME_YES -eq 1 || $DRY_RUN -eq 1 ]]; then
    return 0
  fi
  read -r -p "  $prompt [y/N] " reply
  [[ "$reply" =~ ^[Yy]$ ]]
}

human_kb() {
  local kb=$1
  if [[ $kb -ge 1048576 ]]; then
    awk -v k="$kb" 'BEGIN { printf "%.1f GB", k/1048576 }'
  elif [[ $kb -ge 1024 ]]; then
    awk -v k="$kb" 'BEGIN { printf "%.1f MB", k/1024 }'
  else
    echo "${kb} KB"
  fi
}

dir_size_kb() {
  # Prints 0 for missing/unreadable paths instead of failing the script.
  local path="$1" size
  if [[ -e "$path" ]]; then
    size=$(du -sk "$path" 2>/dev/null | awk '{print $1}')
  fi
  echo "${size:-0}"
}

remove_path() {
  local path="$1"
  local label="${2:-$path}"
  [[ -e "$path" ]] || return 0
  local size_kb
  size_kb=$(dir_size_kb "$path")
  if [[ $DRY_RUN -eq 1 ]]; then
    info "Would remove $label ($(human_kb "$size_kb"))"
    return 0
  fi
  if rm -rf "$path" 2>>"$LOG_FILE"; then
    ok "Removed $label ($(human_kb "$size_kb"))"
    FREED_KB=$((FREED_KB + size_kb))
  else
    warn "Could not remove $label (permission denied or in use)"
  fi
}

empty_dir_contents() {
  # Empties a directory's contents but keeps the directory itself.
  local path="$1"
  local label="${2:-$path}"
  [[ -d "$path" ]] || return 0
  local size_kb
  size_kb=$(dir_size_kb "$path")
  if [[ $size_kb -eq 0 ]]; then
    return 0
  fi
  if [[ $DRY_RUN -eq 1 ]]; then
    info "Would empty $label ($(human_kb "$size_kb"))"
    return 0
  fi
  find "$path" -mindepth 1 -exec rm -rf {} + 2>>"$LOG_FILE" || true
  ok "Emptied $label ($(human_kb "$size_kb"))"
  FREED_KB=$((FREED_KB + size_kb))
}

echo "${BOLD}MacCleanup${RESET} — system check & cleanup"
[[ $DRY_RUN -eq 1 ]] && echo "${DIM}(dry run — nothing will be changed)${RESET}"
echo "Log: $LOG_FILE"

# ---------------------------------------------------------------------------
section "Disk"
df -H / | tail -1 | awk '{printf "  Used: %s / %s (%s full) — %s available\n", $3, $2, $5, $4}' | tee -a "$LOG_FILE" > /dev/null
df -H / | tail -1 | while read -r line; do log "  $line"; done

SMART_STATUS=$(diskutil info / 2>/dev/null | awk -F': ' '/SMART Status/ {print $2}')
if [[ -n "${SMART_STATUS:-}" ]]; then
  if [[ "$SMART_STATUS" == *Verified* ]]; then
    ok "SMART status: $SMART_STATUS"
  else
    warn "SMART status: $SMART_STATUS — back up your data"
  fi
fi

# ---------------------------------------------------------------------------
section "Memory & CPU"
VM_STAT=$(vm_stat 2>/dev/null)
PAGE_SIZE=$(echo "$VM_STAT" | head -1 | grep -o '[0-9]*')
PAGE_SIZE=${PAGE_SIZE:-4096}
FREE_PAGES=$(echo "$VM_STAT" | awk '/Pages free/ {gsub("\\.",""); print $3}')
INACTIVE_PAGES=$(echo "$VM_STAT" | awk '/Pages inactive/ {gsub("\\.",""); print $3}')
if [[ -n "${FREE_PAGES:-}" ]]; then
  FREE_MB=$(( (FREE_PAGES + ${INACTIVE_PAGES:-0}) * PAGE_SIZE / 1048576 ))
  info "Free + reclaimable memory: ~${FREE_MB} MB"
fi
info "Load average / uptime: $(uptime | sed 's/^.*load average/load average/')"

# ---------------------------------------------------------------------------
section "Battery"
BATTERY=$(system_profiler SPPowerDataType 2>/dev/null)
CYCLE_COUNT=$(echo "$BATTERY" | awk -F': ' '/Cycle Count/ {print $2}')
CONDITION=$(echo "$BATTERY" | awk -F': ' '/Condition/ {print $2}')
if [[ -n "${CONDITION:-}" ]]; then
  info "Cycle count: ${CYCLE_COUNT:-unknown}, condition: $CONDITION"
  [[ "$CONDITION" != "Normal" ]] && warn "Battery condition is not Normal"
fi

# ---------------------------------------------------------------------------
section "Software updates"
if command -v softwareupdate >/dev/null; then
  UPDATES=$(softwareupdate -l 2>/dev/null | grep -c '\* Label' || true)
  if [[ "${UPDATES:-0}" -gt 0 ]]; then
    warn "$UPDATES macOS update(s) available — run 'softwareupdate -l' for details"
  else
    ok "macOS is up to date"
  fi
fi

# ---------------------------------------------------------------------------
section "Login (startup) items"
osascript -e 'tell application "System Events" to get the name of every login item' 2>/dev/null \
  | tr ',' '\n' | sed 's/^ *//' | while read -r item; do
    [[ -n "$item" ]] && info "$item"
  done

# ---------------------------------------------------------------------------
section "Homebrew"
if command -v brew >/dev/null; then
  OUTDATED=$(brew outdated 2>/dev/null | wc -l | tr -d ' ')
  info "$OUTDATED outdated package(s)"
  [[ "$OUTDATED" -gt 0 ]] && info "Run 'brew upgrade' to update them"
else
  info "Homebrew not installed"
fi

# ---------------------------------------------------------------------------
section "Largest known cache/support directories"
declare -a CANDIDATES=(
  "$HOME/Library/Caches:User caches"
  "$HOME/Library/Logs:User logs"
  "$HOME/.Trash:Trash"
  "$HOME/Downloads:Downloads"
  "$HOME/Library/Developer/Xcode/DerivedData:Xcode DerivedData"
  "$HOME/Library/Developer/Xcode/Archives:Xcode Archives"
  "$HOME/Library/Developer/CoreSimulator/Caches:iOS Simulator caches"
  "$HOME/Library/Containers:App containers"
)
for entry in "${CANDIDATES[@]}"; do
  path="${entry%%:*}"; label="${entry##*:}"
  [[ -e "$path" ]] || continue
  size_kb=$(dir_size_kb "$path")
  [[ "$size_kb" -gt 0 ]] && info "$(human_kb "$size_kb")  $label  ${DIM}($path)${RESET}"
done

# ===========================================================================
section "Cleanup"

# --- Trash ---
if confirm "Empty Trash?"; then
  empty_dir_contents "$HOME/.Trash" "Trash"
fi

# --- User caches ---
if confirm "Clear user app caches (~/Library/Caches)?"; then
  if [[ -d "$HOME/Library/Caches" ]]; then
    for sub in "$HOME/Library/Caches"/*; do
      [[ -e "$sub" ]] || continue
      remove_path "$sub" "$(basename "$sub")"
    done
  fi
fi

# --- Logs ---
if confirm "Delete user log files older than 7 days (~/Library/Logs)?"; then
  if [[ -d "$HOME/Library/Logs" ]]; then
    if [[ $DRY_RUN -eq 1 ]]; then
      find "$HOME/Library/Logs" -type f -mtime +7 -not -path "$LOG_DIR/*" | while read -r f; do
        info "Would remove $f"
      done
    else
      DELETED=$(find "$HOME/Library/Logs" -type f -mtime +7 -not -path "$LOG_DIR/*" -print -delete 2>>"$LOG_FILE" | wc -l | tr -d ' ')
      ok "Removed $DELETED old log file(s)"
    fi
  fi
fi

# --- Homebrew cleanup ---
if command -v brew >/dev/null; then
  if confirm "Run 'brew cleanup' (removes old package versions/downloads)?"; then
    if [[ $DRY_RUN -eq 1 ]]; then
      brew cleanup --dry-run 2>&1 | tee -a "$LOG_FILE"
    else
      brew cleanup -s 2>&1 | tee -a "$LOG_FILE"
      ok "Homebrew cleaned"
    fi
  fi
fi

# --- Old installers in Downloads ---
if confirm "Remove installers (.dmg/.pkg) in ~/Downloads older than 30 days?"; then
  if [[ -d "$HOME/Downloads" ]]; then
    while IFS= read -r -d '' f; do
      remove_path "$f" "$(basename "$f")"
    done < <(find "$HOME/Downloads" -maxdepth 1 \( -iname '*.dmg' -o -iname '*.pkg' \) -mtime +30 -print0 2>/dev/null)
  fi
fi

if [[ $DEEP -eq 1 ]]; then
  section "Deep cleanup (developer tools)"

  if confirm "Remove Xcode DerivedData (safe — regenerated on next build)?"; then
    remove_path "$HOME/Library/Developer/Xcode/DerivedData" "Xcode DerivedData"
  fi

  if confirm "Remove old iOS Simulator devices/caches?"; then
    if [[ $DRY_RUN -eq 0 ]] && command -v xcrun >/dev/null; then
      xcrun simctl delete unavailable 2>>"$LOG_FILE" || true
    fi
    remove_path "$HOME/Library/Developer/CoreSimulator/Caches" "Simulator caches"
  fi

  if command -v docker >/dev/null && docker info >/dev/null 2>&1; then
    if confirm "Run 'docker system prune -f' (removes stopped containers, unused images/volumes)?"; then
      if [[ $DRY_RUN -eq 0 ]]; then
        docker system prune -f 2>&1 | tee -a "$LOG_FILE"
        ok "Docker pruned"
      else
        info "Would run: docker system prune -f"
      fi
    fi
  fi

  if command -v npm >/dev/null; then
    if confirm "Run 'npm cache clean --force'?"; then
      if [[ $DRY_RUN -eq 0 ]]; then
        npm cache clean --force 2>&1 | tee -a "$LOG_FILE"
        ok "npm cache cleaned"
      else
        info "Would run: npm cache clean --force"
      fi
    fi
  fi

  if command -v pip3 >/dev/null; then
    if confirm "Run 'pip3 cache purge'?"; then
      if [[ $DRY_RUN -eq 0 ]]; then
        pip3 cache purge 2>&1 | tee -a "$LOG_FILE"
        ok "pip cache purged"
      else
        info "Would run: pip3 cache purge"
      fi
    fi
  fi
fi

# ---------------------------------------------------------------------------
section "Summary"
if [[ $DRY_RUN -eq 1 ]]; then
  info "Dry run complete — nothing was changed"
else
  info "Freed approximately $(human_kb "$FREED_KB")"
fi
info "Full log: $LOG_FILE"
df -H / | tail -1 | awk '{printf "  Disk now: %s used / %s (%s available)\n", $3, $2, $4}' | tee -a "$LOG_FILE" > /dev/null
