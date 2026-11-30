import type { SavedGame } from "./types";

const STORAGE_KEY = "modified-chess-saved-game";

// localStorage can throw (private browsing, storage full), so failures are logged, not fatal.

export function saveGame(game: SavedGame): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    } catch (error) {
        console.warn("Could not save the game", error);
    }
}

export function loadGame(): SavedGame | null {
    try {
        const text = localStorage.getItem(STORAGE_KEY);
        return text ? JSON.parse(text) as SavedGame : null;
    } catch (error) {
        console.warn("Could not load the saved game", error);
        return null;
    }
}

export function deleteSavedGame(): void {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
        console.warn("Could not delete the saved game", error);
    }
}
