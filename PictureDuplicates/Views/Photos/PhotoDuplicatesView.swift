import SwiftUI

struct PhotoDuplicatesView: View {
    @EnvironmentObject var appState: AppState

    var finder: PhotoDuplicateFinder { appState.photoFinder }

    var body: some View {
        NavigationView {
            Group {
                if finder.duplicateGroups.isEmpty && !finder.isScanning {
                    emptyState
                } else {
                    list
                }
            }
            .navigationTitle("Photo Duplicates")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    if finder.isScanning {
                        Button("Cancel") { finder.cancelScan() }
                    } else {
                        Button("Scan") { finder.startScan() }
                    }
                }
            }
            .overlay(alignment: .bottom) {
                if finder.isScanning {
                    scanningBanner
                }
            }
        }
    }

    private var list: some View {
        List(finder.duplicateGroups) { group in
            NavigationLink(destination: PhotoGroupView(group: group)) {
                photoGroupRow(group)
            }
        }
        .listStyle(.plain)
    }

    private func photoGroupRow(_ group: DuplicateGroup<PhotoItem>) -> some View {
        HStack(spacing: 12) {
            // Show first two thumbnails side by side
            HStack(spacing: 2) {
                ForEach(group.items.prefix(3)) { item in
                    ThumbnailView(asset: item.asset, size: 52)
                }
            }
            VStack(alignment: .leading, spacing: 4) {
                Text("\(group.items.count) identical photos")
                    .font(.subheadline.bold())
                Text("\(group.items.dropFirst().reduce(0) { $0 + $1.fileSize }.formattedSize) wasted")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
        }
        .padding(.vertical, 4)
    }

    private var emptyState: some View {
        VStack(spacing: 16) {
            Image(systemName: "photo.on.rectangle.angled")
                .font(.system(size: 56))
                .foregroundColor(.secondary)
            Text(finder.totalScanned == 0 ? "Tap Scan to find duplicate photos" : "No duplicate photos found")
                .font(.headline)
                .foregroundColor(.secondary)
        }
    }

    private var scanningBanner: some View {
        VStack(spacing: 6) {
            ProgressView(value: finder.progress)
                .tint(.blue)
            Text("Scanning \(Int(finder.progress * 100))%…")
                .font(.caption)
                .foregroundColor(.secondary)
        }
        .padding()
        .background(.regularMaterial)
        .cornerRadius(12)
        .padding()
    }
}

private extension Int64 {
    var formattedSize: String {
        ByteCountFormatter.string(fromByteCount: self, countStyle: .file)
    }
}
