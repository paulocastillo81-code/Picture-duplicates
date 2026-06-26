import MediaPlayer

struct MusicItem: Identifiable {
    let id: String          // MPMediaEntityPersistentID as String
    let mediaItem: MPMediaItem

    var title: String   { mediaItem.title       ?? "Unknown Title" }
    var artist: String  { mediaItem.artist      ?? "Unknown Artist" }
    var album: String   { mediaItem.albumTitle  ?? "Unknown Album" }
    var duration: TimeInterval { mediaItem.playbackDuration }

    var formattedDuration: String {
        let m = Int(duration) / 60
        let s = Int(duration) % 60
        return String(format: "%d:%02d", m, s)
    }

    // Groups tracks with the same title, artist, and rounded duration
    var duplicateKey: String {
        "\(title.lowercased())_\(artist.lowercased())_\(Int(duration.rounded()))"
    }
}
