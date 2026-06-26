import Foundation

struct DuplicateGroup<T: Identifiable>: Identifiable {
    let id = UUID()
    var items: [T]

    var duplicateCount: Int { items.count - 1 }
}
