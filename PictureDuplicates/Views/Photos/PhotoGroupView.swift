import SwiftUI
import Photos

struct PhotoGroupView: View {
    let group: DuplicateGroup<PhotoItem>

    @EnvironmentObject var appState: AppState
    @Environment(\.dismiss) private var dismiss

    @State private var selectedKeepID: String?
    @State private var showDeleteConfirm = false
    @State private var isDeleting = false
    @State private var deleteError: String?

    private var finder: PhotoDuplicateFinder { appState.photoFinder }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                infoHeader
                photoGrid
                actionButtons
            }
            .padding()
        }
        .navigationTitle("Choose which to keep")
        .navigationBarTitleDisplayMode(.inline)
        .alert("Delete Duplicates?", isPresented: $showDeleteConfirm) {
            Button("Delete", role: .destructive) { performDelete() }
            Button("Cancel", role: .cancel) {}
        } message: {
            let toDelete = group.items.filter { $0.id != selectedKeepID }
            Text("This will delete \(toDelete.count) photo\(toDelete.count == 1 ? "" : "s"). This cannot be undone.")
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

    private var infoHeader: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(group.items.count) identical photos")
                .font(.headline)
            Text("Select the one you want to keep. The rest will be deleted.")
                .font(.subheadline)
                .foregroundColor(.secondary)
        }
    }

    private var photoGrid: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 12)], spacing: 12) {
            ForEach(group.items) { item in
                photoCard(item)
                    .onTapGesture { selectedKeepID = item.id }
            }
        }
    }

    private func photoCard(_ item: PhotoItem) -> some View {
        let isSelected = selectedKeepID == item.id
        return VStack(alignment: .leading, spacing: 6) {
            ZStack(alignment: .topTrailing) {
                ThumbnailView(asset: item.asset, size: 150)
                    .frame(maxWidth: .infinity)
                    .aspectRatio(1, contentMode: .fit)
                if isSelected {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.title2)
                        .foregroundColor(.green)
                        .padding(6)
                }
            }

            VStack(alignment: .leading, spacing: 2) {
                Text(item.resolution)
                    .font(.caption.bold())
                Text(item.formattedFileSize)
                    .font(.caption)
                    .foregroundColor(.secondary)
                if let date = item.creationDate {
                    Text(date, style: .date)
                        .font(.caption2)
                        .foregroundColor(.secondary)
                }
            }
            .padding(.horizontal, 4)
            .padding(.bottom, 6)
        }
        .background(Color(.systemGray6))
        .cornerRadius(10)
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(isSelected ? Color.green : Color.clear, lineWidth: 2)
        )
    }

    private var actionButtons: some View {
        VStack(spacing: 12) {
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
                Text("Tap a photo above to select which one to keep")
                    .font(.caption)
                    .foregroundColor(.secondary)
                    .multilineTextAlignment(.center)
            }
        }
    }

    private func performDelete() {
        guard let keepID = selectedKeepID else { return }
        let toDelete = group.items.filter { $0.id != keepID }
        guard !toDelete.isEmpty else { return }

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
