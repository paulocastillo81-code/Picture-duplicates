import MediaPlayer

@MainActor
class MusicDuplicateFinder: ObservableObject {
    @Published var duplicateGroups: [DuplicateGroup<MusicItem>] = []
    @Published var isScanning = false
    @Published var progress: Double = 0
    @Published var error: String?
    @Published var totalScanned = 0
    @Published var totalDuplicates = 0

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

        let status = await MPMediaLibrary.requestAuthorization()
        guard status == .authorized else {
            error = "Music library access denied. Enable it in Settings → Privacy → Media & Apple Music."
            isScanning = false
            return
        }

        guard !Task.isCancelled else { isScanning = false; return }

        let query = MPMediaQuery.songs()
        guard let items = query.items, !items.isEmpty else {
            isScanning = false
            return
        }

        let total = items.count
        var groupMap: [String: [MusicItem]] = [:]

        for (index, mpItem) in items.enumerated() {
            guard !Task.isCancelled else { break }
            guard let pid = mpItem.value(forProperty: MPMediaItemPropertyPersistentID) as? MPMediaEntityPersistentID else {
                continue
            }
            let item = MusicItem(id: "\(pid)", mediaItem: mpItem)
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
        isScanning = false
    }

    // iOS does not support programmatic deletion of music tracks.
    // We expose a "dismiss group" to hide it from the results after review.
    func dismissGroup(_ group: DuplicateGroup<MusicItem>) {
        duplicateGroups.removeAll { $0.id == group.id }
        totalDuplicates = duplicateGroups.reduce(0) { $0 + $1.duplicateCount }
    }
}
