/*
 * A board is stored as a 64-character string, one character per square from a8 to h1
 * (same order as the squares on the page).
 * "." is an empty square. Letters are pieces: uppercase for white, lowercase for black.
 * A new piece type needs a letter in LETTERS and its markup in PIECE_HTML.
 */
import { King, Queen, Bishop, Knight, Rook, Pawn, Bombs, LastPrism, Monkey, TerraBlade} from "../pieces";
import type { BoardChanges, Color, PieceType, PlacedPiece, Square } from "./types";

const EMPTY = ".";

const LETTERS: Record<PieceType, string> = {
    king: "k",
    queen: "q",
    rook: "r",
    bishop: "b",
    knight: "n",
    pawn: "p",
    bombs: "x",
    lastprism: "l",
    monkey: "m",
    terrablade:"t"
};

const PIECE_HTML: Record<PieceType, string> = {
    king: King,
    queen: Queen,
    rook: Rook,
    bishop: Bishop,
    knight: Knight,
    pawn: Pawn,
    bombs: Bombs,
    lastprism: LastPrism,
    monkey: Monkey,
    terrablade: TerraBlade
};

function squareElements(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>("#gameboard .square"));
}

/** Square name from its position on the page (0 = a8, 63 = h1). */
export function squareName(index: number): Square {
    const file = "abcdefgh"[index % 8];
    const rank = 8 - Math.floor(index / 8);
    return file + rank;
}

/** Position on the page of a square name, the reverse of squareName ("a8" = 0, "h1" = 63). */
export function squareIndex(square: Square): number {
    const file = "abcdefgh".indexOf(square[0]);
    const rank = Number(square[1]);
    return (8 - rank) * 8 + file;
}

/** Position of a square element on the page. Unlike square-id, it does not change between turns. */
export function squarePosition(square: Element): number {
    return squareElements().indexOf(square as HTMLElement);
}

function toLetter(piece: PieceType, color: Color): string {
    const letter = LETTERS[piece];
    if (!letter) throw new Error(`Unknown piece "${piece}": add it to LETTERS and PIECE_HTML in record/board.ts`);
    return color === "white" ? letter.toUpperCase() : letter;
}

function fromLetter(letter: string): { piece: PieceType; color: Color } | null {
    if (letter === EMPTY) return null;
    const piece = (Object.keys(LETTERS) as PieceType[]).find(p => LETTERS[p] === letter.toLowerCase())!;
    const color: Color = letter === letter.toUpperCase() ? "white" : "black";
    return { piece, color };
}

/** Reads the pieces on the page into a board string. */
export function readBoard(): string {
    return squareElements().map(square => {
        const piece = square.firstElementChild;
        if (!piece) return EMPTY;
        const color: Color = piece.firstElementChild?.classList.contains("white") ? "white" : "black";
        return toLetter(piece.id as PieceType, color);
    }).join("");
}

/** Puts the pieces from a board string onto the page. */
export function writeBoard(board: string): void {
    squareElements().forEach((square, i) => {
        const found = fromLetter(board[i]);
        if (found) {
            placePiece(square, found.piece, found.color);
        } else {
            square.innerHTML = "";
        }
    });
}

/** Puts one piece on a square element, replacing whatever was there. */
export function placePiece(square: Element, piece: PieceType, color: Color): void {
    square.innerHTML = PIECE_HTML[piece];
    const element = square.firstElementChild as HTMLElement;
    element.setAttribute("draggable", "true");
    // The colour class goes on the piece's <svg>, which is what the CSS fills
    element.firstElementChild?.classList.add(color);
}

/** Lists the pieces that disappeared and appeared between two boards. */
export function compareBoards(before: string, after: string): BoardChanges {
    const changes: BoardChanges = { removed: [], added: [] };
    for (let i = 0; i < 64; i++) {
        if (before[i] === after[i]) continue;
        const removed = fromLetter(before[i]);
        const added = fromLetter(after[i]);
        if (removed) changes.removed.push({ square: squareName(i), ...removed });
        if (added) changes.added.push({ square: squareName(i), ...added });
    }
    return changes;
}

/** Applies board changes to a board string and returns the new board. */
export function applyChanges(board: string, changes: BoardChanges): string {
    const squares = board.split("");
    const set = (p: PlacedPiece, letter: string) => { squares[squareIndex(p.square)] = letter; };
    changes.removed.forEach(p => set(p, EMPTY));
    changes.added.forEach(p => set(p, toLetter(p.piece, p.color)));
    return squares.join("");
}
