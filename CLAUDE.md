# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

"Dupe Finder" is a native iOS (SwiftUI, iOS 16+) app that scans a user's Photos, Videos, and Music libraries for duplicates and lets them delete (Photos/Videos) or mark-as-reviewed (Music) the extras. There is no backend — everything runs on-device against `Photos`/`PHPhotoLibrary` and `MediaPlayer`/`MPMediaLibrary`.

## Commands

The Xcode project is not committed — it's generated from `project.yml` via [XcodeGen](https://github.com/yonaskolb/XcodeGen).

```bash
# Regenerate PictureDuplicates.xcodeproj after pulling changes or adding/removing/moving files
xcodegen generate

# Open in Xcode
open PictureDuplicates.xcodeproj

# Command-line build (simulator; no code signing needed)
xcodebuild -project PictureDuplicates.xcodeproj -scheme PictureDuplicates \
  -destination 'platform=iOS Simulator,name=iPhone 15' build
```

Run `xcodegen generate` any time `project.yml` changes or files are added/removed — the generated `.xcodeproj` is not tracked in git.

There is currently **no test target and no CI configuration** in this repo. If you add tests, you'll need to add a test target to `project.yml` (or Xcode) and run them with `xcodebuild test -project ... -scheme ... -destination ...`.

Photos/Music library access requires a real permission grant; the simulator has its own seedable Photos library but no real Music library, so Music-scanning features are best verified on a physical device signed with a Development Team (set in `project.yml`'s `DEVELOPMENT_TEAM` or in Xcode's Signing & Capabilities).

## Architecture

The app follows a strict **parallel three-lane structure** — Photos, Videos, and Music each get their own Model, Service (finder), and Views, built the same way. When changing behavior for one media type, check whether the other two need the same change for consistency (see "Repeated logic" below).

```
App/
  PictureDuplicatesApp.swift   @main entry point; owns the single AppState via @StateObject
  AppState.swift                @MainActor ObservableObject holding the three finders; injected as .environmentObject
Models/
  DuplicateGroup<T: Identifiable>   generic wrapper: an array of duplicate items + duplicateCount
  PhotoItem / VideoItem / MusicItem  wrap a PHAsset/MPMediaItem; each defines a `duplicateKey: String`
Services/
  PhotoDuplicateFinder / VideoDuplicateFinder / MusicDuplicateFinder   @MainActor ObservableObject "finders"
Views/
  ContentView            root TabView (Home / Photos / Videos / Music)
  HomeView               dashboard of ScanCard summaries, one per media type
  Photos|Videos|Music/   *DuplicatesView (list of groups) + *GroupView (pick-one-to-keep detail screen)
  Components/            ScanCard (dashboard tile), ThumbnailView (async PHAsset thumbnail loader)
```

### Duplicate detection

Duplicates are found by grouping items keyed on a computed `duplicateKey` string, then keeping only groups with more than one item:

- **Photos**: `creationDate (unix ts) + pixelWidth + pixelHeight + fileSize` (`PhotoItem.duplicateKey`)
- **Videos**: `duration (rounded to nearest second) + fileSize` (`VideoItem.duplicateKey`)
- **Music**: `title + artist (lowercased) + duration (rounded)` (`MusicItem.duplicateKey`)

This is exact-match grouping, not fuzzy/perceptual matching — assets must share the same key exactly to be flagged. If you change a duplicateKey's fields, update the corresponding doc comment and the README's detection-method table together.

### Finder lifecycle (each finder follows this pattern)

1. `startScan()` cancels any in-flight `scanTask` and launches a new one calling `performScan()`.
2. `performScan()` requests the relevant permission (`PHPhotoLibrary.requestAuthorization` for Photos/Videos, `MPMediaLibrary.requestAuthorization` for Music), fetches all assets, builds items, groups them by `duplicateKey` into `groupMap`, checking `Task.isCancelled` between iterations.
3. Published state (`duplicateGroups`, `isScanning`, `progress`, `error`, `totalScanned`, `totalDuplicates`, `spaceSaved`) drives the UI directly — there's no separate view-model layer.
4. Photos/Videos support real deletion via `deleteItems(_:)`, which calls `PHPhotoLibrary.shared().performChanges { PHAssetChangeRequest.deleteAssets(...) }` and then locally removes the deleted items from `duplicateGroups`, recomputing `totalDuplicates`/`spaceSaved`.

### Music is the odd one out

Apple's `MediaPlayer` framework does not allow programmatic deletion of tracks. `MusicDuplicateFinder` has no `deleteItems`; instead it exposes `dismissGroup(_:)` to remove a reviewed group from the results list without touching the library. `MusicGroupView`/`HomeView` should guide the user to delete via the Music app or Finder/iTunes rather than promising in-app deletion — don't add a fake "delete" affordance for Music.

### Repeated logic across finders

`PhotoDuplicateFinder` and `VideoDuplicateFinder` are nearly line-for-line identical (scan loop, cancellation, delete/removeItems, space-saved math), differing mainly in the asset type fetched (`.image` vs `.video`) and the item's extra fields. This duplication is intentional in the current codebase (each finder is small and self-contained); if asked to add a feature to "the scan flow," check whether it belongs in all three finders, not just one, unless the request is media-type-specific.

## Conventions

- All finder classes and `AppState` are `@MainActor` `ObservableObject`s — scanning runs on a cancellable `Task`, not a background thread/queue.
- Views reach shared state via `@EnvironmentObject var appState: AppState`, not through init-injected view models.
- File sizes are formatted with `ByteCountFormatter`; durations are formatted manually as `m:ss` on each item — keep new duration/size fields consistent with these existing formatters rather than introducing new formatting helpers.
- Permission-denied and other user-facing errors are surfaced through each finder's `@Published var error: String?`, not thrown/alerted separately.
