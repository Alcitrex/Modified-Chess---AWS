import type { EventRules } from "../event";

export type Color = "white" | "black";
export type PieceType = "king" | "queen" | "rook" | "bishop" | "knight" | "pawn" | "bombs" | "lastprism" | "monkey" | "terrablade";

/** A square name such as "e2". "a8" is the top-left square, "h1" the bottom-right. */
export type Square = string;

export interface PlacedPiece {
    square: Square;
    piece: PieceType;
    color: Color;
}

/** Every piece that appeared or disappeared on the board. Replaying a game only applies these. */
export interface BoardChanges {
    removed: PlacedPiece[];
    added: PlacedPiece[];
}

export interface MoveEntry {
    type: "move";
    color: Color;
    piece: PieceType;
    from: Square;
    to: Square;
    /** Includes captures and anything a piece ability did, e.g. a bomb explosion. */
    changes: BoardChanges;
}

export interface EventEntry {
    type: "event";
    color: Color;
    name: string;
    /** Includes random results, e.g. where a bomb landed. */
    changes: BoardChanges;
    /** Lasting event rules right after the event. */
    rules: EventRules;
}

export type LogEntry = MoveEntry | EventEntry;

export interface SavedGame {
    entries: LogEntry[];
    /** Board after the last entry, used to check that replaying the entries gives the same board. */
    finalBoard: string;
}
