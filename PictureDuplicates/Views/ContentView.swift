import SwiftUI

struct ContentView: View {
    @EnvironmentObject var appState: AppState

    var body: some View {
        TabView {
            HomeView()
                .tabItem { Label("Home", systemImage: "house.fill") }

            PhotoDuplicatesView()
                .tabItem { Label("Photos", systemImage: "photo.on.rectangle.angled") }

            VideoDuplicatesView()
                .tabItem { Label("Videos", systemImage: "video.fill") }

            MusicDuplicatesView()
                .tabItem { Label("Music", systemImage: "music.note.list") }
        }
    }
}
