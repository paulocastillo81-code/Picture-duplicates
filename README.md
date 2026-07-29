# Dupe Finder — iOS App

A native iPhone app that scans your Photos, Videos, and Music library for duplicates and lets you keep or delete them.

## Features

| Library | Detection method | Action |
|---------|-----------------|--------|
| Photos | Same timestamp + resolution + file size | Delete duplicates, keep one |
| Videos | Same duration (to the second) + file size | Delete duplicates, keep one |
| Music  | Same title + artist + duration | Mark as reviewed (iOS restricts programmatic deletion) |

## Getting Started

### Prerequisites

- Mac with Xcode 15+
- [xcodegen](https://github.com/yonaskolb/XcodeGen) (`brew install xcodegen`)
- Apple Developer account (free tier is fine for device testing)

### Build & Run

```bash
git clone https://github.com/paulocastillo81-code/Picture-duplicates.git
cd Picture-duplicates

# Generate the Xcode project
xcodegen generate

# Open in Xcode
open PictureDuplicates.xcodeproj
```

In Xcode:
1. Select your iPhone as the run destination
2. Set your Development Team in **Signing & Capabilities**
3. Press **⌘R** to build and install

### Permissions

The app requests two permissions at runtime:
- **Photos** — to read and delete duplicate photos/videos
- **Media & Apple Music** — to scan for duplicate tracks

## Architecture

```
PictureDuplicates/
├── App/
│   ├── PictureDuplicatesApp.swift   # @main entry point
│   └── AppState.swift               # shared ObservableObject container
├── Models/
│   ├── DuplicateGroup.swift         # generic group of duplicate items
│   ├── PhotoItem.swift              # PHAsset wrapper + duplicate key
│   ├── VideoItem.swift
│   └── MusicItem.swift              # MPMediaItem wrapper
├── Services/
│   ├── PhotoDuplicateFinder.swift   # scans & groups duplicate photos
│   ├── VideoDuplicateFinder.swift
│   └── MusicDuplicateFinder.swift
└── Views/
    ├── ContentView.swift            # root TabView
    ├── HomeView.swift               # scan cards dashboard
    ├── Photos/
    │   ├── PhotoDuplicatesView.swift
    │   └── PhotoGroupView.swift     # pick-one-to-keep + delete
    ├── Videos/
    │   ├── VideoDuplicatesView.swift
    │   └── VideoGroupView.swift     # preview + pick-one-to-keep + delete
    ├── Music/
    │   ├── MusicDuplicatesView.swift
    │   └── MusicGroupView.swift     # review + mark-as-done
    └── Components/
        ├── ScanCard.swift           # reusable dashboard card
        └── ThumbnailView.swift      # async PHAsset thumbnail loader
```

## Notes

- **Music deletion**: Apple's MediaPlayer framework does not allow apps to delete tracks. The app identifies duplicates and instructs you to remove extras via the Music app or Finder/iTunes on a Mac.
- **iCloud photos**: Scans local metadata only; iCloud-only assets show a placeholder until downloaded.

## MacCleanup

Looking for a Mac (not iPhone) system check & cleanup tool? See [`MacCleanup/`](MacCleanup/) —
a one-click script that reports on disk/memory/battery health and clears Trash, caches,
old logs, and stale installers.
