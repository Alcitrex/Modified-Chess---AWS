import { authEnabled, getIdToken } from "../auth";
import { config } from "../config";
import type { SavedGame } from "./types";

const STORAGE_KEY = "modified-chess-saved-game";

/*
 * Signed-in players (auth enabled) save to the API, one game per account.
 * Without the VITE_* settings (local dev) the game saves to localStorage as before.
 * Failures are logged, not fatal: the game keeps running if a save doesn't go through.
 */

async function cloudRequest(method: string, body?: unknown): Promise<Response> {
    const token = await getIdToken();
    return fetch(`${config.apiUrl}/game`, {
        method,
        headers: {
            Authorization: `Bearer ${token}`,
            ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
}

/* Saves happen after every move, so queue them: two quick moves must reach the server in order */
let cloudQueue: Promise<unknown> = Promise.resolve();

function queueCloud(task: () => Promise<void>): Promise<void> {
    const next = cloudQueue.then(task).catch(error => console.warn("Cloud save failed", error));
    cloudQueue = next;
    return next;
}

export function saveGame(game: SavedGame): void {
    if (authEnabled) {
        void queueCloud(async () => {
            const response = await cloudRequest("PUT", { state: game });
            if (!response.ok) throw new Error(`PUT /game returned ${response.status}`);
        });
        return;
    }
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    } catch (error) {
        console.warn("Could not save the game", error);
    }
}

export async function loadGame(): Promise<SavedGame | null> {
    if (authEnabled) {
        try {
            const response = await cloudRequest("GET");
            if (response.status === 404) return null;
            if (!response.ok) throw new Error(`GET /game returned ${response.status}`);
            return (await response.json()).state as SavedGame;
        } catch (error) {
            console.warn("Could not load the saved game", error);
            return null;
        }
    }
    try {
        const text = localStorage.getItem(STORAGE_KEY);
        return text ? JSON.parse(text) as SavedGame : null;
    } catch (error) {
        console.warn("Could not load the saved game", error);
        return null;
    }
}

export async function deleteSavedGame(): Promise<void> {
    if (authEnabled) {
        await queueCloud(async () => {
            const response = await cloudRequest("DELETE");
            if (!response.ok) throw new Error(`DELETE /game returned ${response.status}`);
        });
        return;
    }
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
        console.warn("Could not delete the saved game", error);
    }
}
