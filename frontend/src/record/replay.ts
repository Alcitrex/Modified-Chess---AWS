/*
 * Rebuilds a game from its saved entries. Only the recorded changes are applied;
 * no game rules or events are run, so later rule changes can't alter old games.
 */
import type { EventRules } from "../event";
import { applyChanges } from "./board";
import type { LogEntry } from "./types";

export interface GameState {
    board: string;
    rules: EventRules;
}

export function applyEntry(state: GameState, entry: LogEntry): GameState {
    return {
        board: applyChanges(state.board, entry.changes),
        rules: entry.type === "event" ? structuredClone(entry.rules) : state.rules,
    };
}

export function replay(start: GameState, entries: LogEntry[]): GameState {
    return entries.reduce(applyEntry, start);
}
