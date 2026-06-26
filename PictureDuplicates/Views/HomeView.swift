import SwiftUI

struct HomeView: View {
    @EnvironmentObject var appState: AppState

    var body: some View {
        NavigationView {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Text("Scan your library and remove duplicates to free up space.")
                        .font(.subheadline)
                        .foregroundColor(.secondary)

                    ScanCard(
                        title: "Photos",
                        icon: "photo.on.rectangle.angled",
                        color: .blue,
                        isScanning: appState.photoFinder.isScanning,
                        progress: appState.photoFinder.progress,
                        totalScanned: appState.photoFinder.totalScanned,
                        duplicateCount: appState.photoFinder.totalDuplicates,
                        spaceSaved: appState.photoFinder.spaceSaved,
                        onScan: { appState.photoFinder.startScan() },
                        destination: AnyView(PhotoDuplicatesView())
                    )

                    ScanCard(
                        title: "Videos",
                        icon: "video.fill",
                        color: .red,
                        isScanning: appState.videoFinder.isScanning,
                        progress: appState.videoFinder.progress,
                        totalScanned: appState.videoFinder.totalScanned,
                        duplicateCount: appState.videoFinder.totalDuplicates,
                        spaceSaved: appState.videoFinder.spaceSaved,
                        onScan: { appState.videoFinder.startScan() },
                        destination: AnyView(VideoDuplicatesView())
                    )

                    ScanCard(
                        title: "Music",
                        icon: "music.note.list",
                        color: .purple,
                        isScanning: appState.musicFinder.isScanning,
                        progress: appState.musicFinder.progress,
                        totalScanned: appState.musicFinder.totalScanned,
                        duplicateCount: appState.musicFinder.totalDuplicates,
                        spaceSaved: 0,
                        onScan: { appState.musicFinder.startScan() },
                        destination: AnyView(MusicDuplicatesView())
                    )

                    if let err = appState.photoFinder.error ?? appState.videoFinder.error ?? appState.musicFinder.error {
                        Label(err, systemImage: "exclamationmark.triangle.fill")
                            .font(.footnote)
                            .foregroundColor(.red)
                            .padding(.top, 4)
                    }
                }
                .padding()
            }
            .navigationTitle("Duplicate Finder")
        }
    }
}
