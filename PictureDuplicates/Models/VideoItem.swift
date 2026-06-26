import Photos

struct VideoItem: Identifiable, Hashable {
    let id: String
    let asset: PHAsset
    let fileSize: Int64
    let duration: TimeInterval  // seconds

    var creationDate: Date? { asset.creationDate }

    var formattedDuration: String {
        let m = Int(duration) / 60
        let s = Int(duration) % 60
        return String(format: "%d:%02d", m, s)
    }

    var formattedFileSize: String {
        ByteCountFormatter.string(fromByteCount: fileSize, countStyle: .file)
    }

    // Groups videos with the same duration (to the second) and file size
    var duplicateKey: String {
        "\(Int(duration.rounded()))_\(fileSize)"
    }

    static func == (lhs: VideoItem, rhs: VideoItem) -> Bool { lhs.id == rhs.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}
