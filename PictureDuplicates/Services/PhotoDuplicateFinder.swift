import Photos

@MainActor
class PhotoDuplicateFinder: ObservableObject {
    @Published var duplicateGroups: [DuplicateGroup<PhotoItem>] = []
    @Published var isScanning = false
    @Published var progress: Double = 0
    @Published var error: String?
    @Published var totalScanned = 0
    @Published var totalDuplicates = 0
    @Published var spaceSaved: Int64 = 0

    private var scanTask: Task<Void, Never>?

    func startScan() {
        scanTask?.cancel()
        scanTask = Task { await performScan() }
    }

    func cancelScan() {
        scanTask?.cancel()
        isScanning = false
    }

    private func performScan() async {
        isScanning = true
        progress = 0
        duplicateGroups = []
        error = nil

        let authorized = await withCheckedContinuation { continuation in
            PHPhotoLibrary.requestAuthorization(for: .readWrite) { status in
                continuation.resume(returning: status == .authorized || status == .limited)
            }
        }
        guard authorized else {
            error = "Photo library access denied. Enable it in Settings → Privacy → Photos."
            isScanning = false
            return
        }

        guard !Task.isCancelled else { isScanning = false; return }

        // Collect all photo assets
        let fetchOptions = PHFetchOptions()
        fetchOptions.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
        let result = PHAsset.fetchAssets(with: .image, options: fetchOptions)

        var assets: [PHAsset] = []
        result.enumerateObjects { asset, _, _ in assets.append(asset) }

        let total = assets.count
        guard total > 0 else { isScanning = false; return }

        // Build PhotoItems using PHAssetResource for file size (no image loading needed)
        var groupMap: [String: [PhotoItem]] = [:]

        for (index, asset) in assets.enumerated() {
            guard !Task.isCancelled else { break }

            let resources = PHAssetResource.assetResources(for: asset)
            let fileSize = resources
                .compactMap { $0.value(forKey: "fileSize") as? Int }
                .reduce(0, +)

            let item = PhotoItem(
                id: asset.localIdentifier,
                asset: asset,
                fileSize: Int64(fileSize)
            )
            groupMap[item.duplicateKey, default: []].append(item)
            progress = Double(index + 1) / Double(total)
        }

        let groups = groupMap.values
            .filter { $0.count > 1 }
            .map { DuplicateGroup(items: $0) }
            .sorted { $0.items.count > $1.items.count }

        duplicateGroups = groups
        totalScanned = total
        totalDuplicates = groups.reduce(0) { $0 + $1.duplicateCount }
        spaceSaved = groups.reduce(0) { sum, group in
            sum + group.items.dropFirst().reduce(0) { $0 + $1.fileSize }
        }
        isScanning = false
    }

    // Deletes the given items from the photo library. iOS will show its own confirmation prompt.
    func deleteItems(_ items: [PhotoItem]) async throws {
        let assets = items.map(\.asset) as NSArray
        try await PHPhotoLibrary.shared().performChanges {
            PHAssetChangeRequest.deleteAssets(assets)
        }
        removeItems(items)
    }

    private func removeItems(_ items: [PhotoItem]) {
        let ids = Set(items.map(\.id))
        duplicateGroups = duplicateGroups.compactMap { group in
            let remaining = group.items.filter { !ids.contains($0.id) }
            return remaining.count > 1 ? DuplicateGroup(items: remaining) : nil
        }
        totalDuplicates = duplicateGroups.reduce(0) { $0 + $1.duplicateCount }
        spaceSaved = duplicateGroups.reduce(0) { sum, group in
            sum + group.items.dropFirst().reduce(0) { $0 + $1.fileSize }
        }
    }
}
