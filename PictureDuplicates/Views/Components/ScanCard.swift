import SwiftUI

struct ScanCard: View {
    let title: String
    let icon: String
    let color: Color
    let isScanning: Bool
    let progress: Double
    let totalScanned: Int
    let duplicateCount: Int
    let spaceSaved: Int64       // 0 for music
    let onScan: () -> Void
    let destination: AnyView

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 12) {
                Image(systemName: icon)
                    .font(.title2)
                    .foregroundColor(color)
                    .frame(width: 32)

                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.headline)
                    if totalScanned > 0 {
                        Text("\(totalScanned) scanned · \(duplicateCount) duplicates")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }

                Spacer()

                if totalScanned > 0 && duplicateCount > 0 {
                    NavigationLink(destination: destination) {
                        Text("View")
                            .font(.subheadline.bold())
                            .foregroundColor(color)
                    }
                }
            }

            if isScanning {
                VStack(alignment: .leading, spacing: 4) {
                    ProgressView(value: progress)
                        .tint(color)
                    Text("Scanning… \(Int(progress * 100))%")
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            } else {
                HStack {
                    if spaceSaved > 0 {
                        Label(
                            ByteCountFormatter.string(fromByteCount: spaceSaved, countStyle: .file) + " recoverable",
                            systemImage: "arrow.down.circle"
                        )
                        .font(.caption)
                        .foregroundColor(.secondary)
                    }
                    Spacer()
                    Button(totalScanned > 0 ? "Rescan" : "Scan Now") {
                        onScan()
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(color)
                    .controlSize(.small)
                }
            }
        }
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(14)
    }
}
