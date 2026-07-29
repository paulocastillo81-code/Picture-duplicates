import SwiftUI
import AVKit
import Photos

struct VideoGroupView: View {
    let group: DuplicateGroup<VideoItem>

    @EnvironmentObject var appState: AppState
    @Environment(\.dismiss) private var dismiss

    @State private var selectedKeepID: String?
    @State private var showDeleteConfirm = false
    @State private var isDeleting = false
    @State private var deleteError: String?
    @State private var previewItem: VideoItem?

    private var finder: VideoDuplicateFinder { appState.videoFinder }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("\(group.items.count) identical videos")
                        .font(.headline)
                    Text("Select the one you want to keep. The rest will be deleted.")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                }

                ForEach(group.items) { item in
                    videoCard(item)
                }

                Button {
                    showDeleteConfirm = true
                } label: {
                    Label("Delete Duplicates", systemImage: "trash")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .tint(.red)
                .disabled(selectedKeepID == nil || isDeleting)

                if selectedKeepID == nil {
                    Text("Tap a video above to select which one to keep")
                        .font(.caption)
                        .foregroundColor(.secondary)
                        .multilineTextAlignment(.center)
                        .frame(maxWidth: .infinity)
                }
            }
            .padding()
        }
        .navigationTitle("Choose which to keep")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $previewItem) { item in
            VideoPlayerView(asset: item.asset)
        }
        .alert("Delete Duplicates?", isPresented: $showDeleteConfirm) {
            Button("Delete", role: .destructive) { performDelete() }
            Button("Cancel", role: .cancel) {}
        } message: {
            let count = group.items.filter { $0.id != selectedKeepID }.count
            Text("This will delete \(count) video\(count == 1 ? "" : "s"). This cannot be undone.")
        }
        .alert("Error", isPresented: .constant(deleteError != nil)) {
            Button("OK") { deleteError = nil }
        } message: {
            Text(deleteError ?? "")
        }
        .overlay {
            if isDeleting {
                ProgressView("Deleting…")
                    .padding(24)
                    .background(.regularMaterial)
                    .cornerRadius(14)
            }
        }
    }

    private func videoCard(_ item: VideoItem) -> some View {
        let isSelected = selectedKeepID == item.id
        return HStack(spacing: 12) {
            ZStack(alignment: .topTrailing) {
                ThumbnailView(asset: item.asset, size: 90)
                Image(systemName: "play.circle.fill")
                    .font(.title3)
                    .foregroundColor(.white)
                    .shadow(radius: 2)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .frame(width: 90, height: 90)
            .onTapGesture { previewItem = item }

            VStack(alignment: .leading, spacing: 4) {
                Text("Duration: \(item.formattedDuration)")
                    .font(.subheadline.bold())
                Text(item.formattedFileSize)
                    .font(.caption)
                    .foregroundColor(.secondary)
                if let date = item.creationDate {
                    Text(date, style: .date)
                        .font(.caption2)
                        .foregroundColor(.secondary)
                }
                Button("Tap to preview") { previewItem = item }
                    .font(.caption)
                    .foregroundColor(.blue)
            }

            Spacer()

            Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                .font(.title2)
                .foregroundColor(isSelected ? .green : .secondary)
        }
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(12)
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(isSelected ? Color.green : Color.clear, lineWidth: 2)
        )
        .onTapGesture { selectedKeepID = item.id }
    }

    private func performDelete() {
        guard let keepID = selectedKeepID else { return }
        let toDelete = group.items.filter { $0.id != keepID }
        isDeleting = true
        Task {
            do {
                try await finder.deleteItems(toDelete)
                dismiss()
            } catch {
                deleteError = error.localizedDescription
            }
            isDeleting = false
        }
    }
}

struct VideoPlayerView: View {
    let asset: PHAsset
    @State private var player: AVPlayer?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack {
            HStack {
                Spacer()
                Button("Done") { dismiss() }.padding()
            }
            if let player {
                VideoPlayer(player: player)
            } else {
                ProgressView().onAppear(perform: loadPlayer)
            }
        }
        .onAppear(perform: loadPlayer)
        .onDisappear { player?.pause() }
    }

    private func loadPlayer() {
        let options = PHVideoRequestOptions()
        options.isNetworkAccessAllowed = true
        PHImageManager.default().requestAVAsset(forVideo: asset, options: options) { avAsset, _, _ in
            guard let avAsset else { return }
            DispatchQueue.main.async {
                player = AVPlayer(playerItem: AVPlayerItem(asset: avAsset))
                player?.play()
            }
        }
    }
}
