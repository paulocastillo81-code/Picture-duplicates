import Photos

struct PhotoItem: Identifiable, Hashable {
    let id: String          // PHAsset.localIdentifier
    let asset: PHAsset
    let fileSize: Int64     // bytes from PHAssetResource

    var creationDate: Date? { asset.creationDate }
    var pixelWidth: Int { asset.pixelWidth }
    var pixelHeight: Int { asset.pixelHeight }
    var resolution: String { "\(pixelWidth) × \(pixelHeight)" }

    var formattedFileSize: String {
        ByteCountFormatter.string(fromByteCount: fileSize, countStyle: .file)
    }

    // Groups photos that are identical: same timestamp, dimensions, and size
    var duplicateKey: String {
        let ts = Int64(asset.creationDate?.timeIntervalSince1970 ?? 0)
        return "\(ts)_\(pixelWidth)_\(pixelHeight)_\(fileSize)"
    }

    static func == (lhs: PhotoItem, rhs: PhotoItem) -> Bool { lhs.id == rhs.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}
