import SwiftUI

struct VideoDuplicatesView: View {
    @EnvironmentObject var appState: AppState

    var finder: VideoDuplicateFinder { appState.videoFinder }

    var body: some View {
        NavigationView {
            Group {
                if finder.duplicateGroups.isEmpty && !finder.isScanning {
                    emptyState
                } else {
                    list
                }
            }
            .navigationTitle("Video Duplicates")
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
                if finder.isScanning { scanningBanner }
            }
        }
    }

    private var list: some View {
        List(finder.duplicateGroups) { group in
            NavigationLink(destination: VideoGroupView(group: group)) {
                HStack(spacing: 12) {
                    ThumbnailView(asset: group.items[0].asset, size: 52)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("\(group.items.count) identical videos")
                            .font(.subheadline.bold())
                        Text("Duration: \(group.items[0].formattedDuration)")
                            .font(.caption)
                            .foregroundColor(.secondary)
                        let waste = group.items.dropFirst().reduce(Int64(0)) { $0 + $1.fileSize }
                        Text("\(ByteCountFormatter.string(fromByteCount: waste, countStyle: .file)) wasted")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }
                .padding(.vertical, 4)
            }
        }
        .listStyle(.plain)
    }

    private var emptyState: some View {
        VStack(spacing: 16) {
            Image(systemName: "video.fill")
                .font(.system(size: 56))
                .foregroundColor(.secondary)
            Text(finder.totalScanned == 0 ? "Tap Scan to find duplicate videos" : "No duplicate videos found")
                .font(.headline)
                .foregroundColor(.secondary)
        }
    }

    private var scanningBanner: some View {
        VStack(spacing: 6) {
            ProgressView(value: finder.progress).tint(.red)
            Text("Scanning \(Int(finder.progress * 100))%…")
                .font(.caption).foregroundColor(.secondary)
        }
        .padding()
        .background(.regularMaterial)
        .cornerRadius(12)
        .padding()
    }
}
