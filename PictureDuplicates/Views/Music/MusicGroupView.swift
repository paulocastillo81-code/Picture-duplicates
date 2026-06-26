import SwiftUI
import MediaPlayer

struct MusicGroupView: View {
    let group: DuplicateGroup<MusicItem>

    @EnvironmentObject var appState: AppState
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                notice
                trackList
                dismissButton
            }
            .padding()
        }
        .navigationTitle("Duplicate Tracks")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var notice: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("Manual action required", systemImage: "info.circle")
                .font(.subheadline.bold())
                .foregroundColor(.purple)
            Text("iOS doesn't allow apps to delete music. To remove duplicates, delete them in the Music app or via Finder / iTunes on your Mac.")
                .font(.subheadline)
                .foregroundColor(.secondary)
        }
        .padding()
        .background(Color.purple.opacity(0.08))
        .cornerRadius(12)
    }

    private var trackList: some View {
        VStack(spacing: 10) {
            ForEach(group.items) { item in
                trackRow(item)
            }
        }
    }

    private func trackRow(_ item: MusicItem) -> some View {
        HStack(spacing: 14) {
            artworkView(item)

            VStack(alignment: .leading, spacing: 3) {
                Text(item.title)
                    .font(.subheadline.bold())
                    .lineLimit(1)
                Text(item.artist)
                    .font(.caption)
                    .foregroundColor(.secondary)
                    .lineLimit(1)
                Text("\(item.album) · \(item.formattedDuration)")
                    .font(.caption2)
                    .foregroundColor(.secondary)
                    .lineLimit(1)
            }
            Spacer()
        }
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(10)
    }

    private func artworkView(_ item: MusicItem) -> some View {
        Group {
            if let artwork = item.mediaItem.artwork,
               let img = artwork.image(at: CGSize(width: 50, height: 50)) {
                Image(uiImage: img)
                    .resizable()
                    .scaledToFill()
            } else {
                Image(systemName: "music.note")
                    .font(.title3)
                    .foregroundColor(.purple)
            }
        }
        .frame(width: 50, height: 50)
        .background(Color(.systemGray5))
        .cornerRadius(6)
    }

    private var dismissButton: some View {
        Button {
            appState.musicFinder.dismissGroup(group)
            dismiss()
        } label: {
            Label("Mark as Reviewed", systemImage: "checkmark.circle")
                .frame(maxWidth: .infinity)
        }
        .buttonStyle(.borderedProminent)
        .tint(.purple)
    }
}
