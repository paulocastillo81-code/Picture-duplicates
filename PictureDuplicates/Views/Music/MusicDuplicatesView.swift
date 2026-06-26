import SwiftUI

struct MusicDuplicatesView: View {
    @EnvironmentObject var appState: AppState

    var finder: MusicDuplicateFinder { appState.musicFinder }

    var body: some View {
        NavigationView {
            Group {
                if finder.duplicateGroups.isEmpty && !finder.isScanning {
                    emptyState
                } else {
                    list
                }
            }
            .navigationTitle("Music Duplicates")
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
            NavigationLink(destination: MusicGroupView(group: group)) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(group.items[0].title)
                        .font(.subheadline.bold())
                        .lineLimit(1)
                    Text(group.items[0].artist)
                        .font(.caption)
                        .foregroundColor(.secondary)
                    Text("\(group.items.count) copies · \(group.items[0].formattedDuration)")
                        .font(.caption2)
                        .foregroundColor(.secondary)
                }
                .padding(.vertical, 4)
            }
        }
        .listStyle(.plain)
    }

    private var emptyState: some View {
        VStack(spacing: 16) {
            Image(systemName: "music.note.list")
                .font(.system(size: 56))
                .foregroundColor(.secondary)
            Text(finder.totalScanned == 0 ? "Tap Scan to find duplicate tracks" : "No duplicate tracks found")
                .font(.headline)
                .foregroundColor(.secondary)
        }
    }

    private var scanningBanner: some View {
        VStack(spacing: 6) {
            ProgressView(value: finder.progress).tint(.purple)
            Text("Scanning \(Int(finder.progress * 100))%…")
                .font(.caption).foregroundColor(.secondary)
        }
        .padding()
        .background(.regularMaterial)
        .cornerRadius(12)
        .padding()
    }
}
