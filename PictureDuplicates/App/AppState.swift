import Foundation

@MainActor
class AppState: ObservableObject {
    let photoFinder = PhotoDuplicateFinder()
    let videoFinder = VideoDuplicateFinder()
    let musicFinder = MusicDuplicateFinder()
}
