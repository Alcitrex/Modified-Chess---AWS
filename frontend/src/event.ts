import { Pawn, Bombs, Queen, Rook, Bishop, Monkey, Knight, King, LastPrism, TerraBlade } from "./pieces";

type Color = "black" | "white";

/*
 * Lasting rules that events can turn on, per player.
 * Keep every such rule in here: this object is saved with the game and restored on reload.
 * Events that only add or remove pieces need nothing here; board changes are saved automatically.
 */
export const eventRules = {
    pawnsAsRooks: { white: false, black: false } as Record<Color, boolean>,
};
export type EventRules = typeof eventRules;
const bomb_explosion_points = [8, -8, 1, -1, 9, 7, -7, -9];
/*Gets all squares currently on the board*/



function squares(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>("#gameboard .square"));
}

function placePiece(square: HTMLElement, pieceHtml: string, color: Color): void {
    square.innerHTML = pieceHtml;
    const piece = square.firstElementChild as HTMLElement;
    piece.setAttribute("draggable", "true");
    piece.firstElementChild?.classList.add(color);
}

function onOwnSide(domIndex: number, color: Color): boolean {
    return color === "white" ? domIndex >= 32 : domIndex < 32;
}

function findLetter(column: number): string {
    let letter = "a"
    switch (column) {
    case 0:
        letter = "a";
        break;
    case 1:
        letter = "b";
        break;
    case 2:
        letter = "c";
        break;
    case 3:
        letter = "d";
        break;
    case 4:
        letter = "e";
        break;
    case 5:
        letter = "f";
        break;
    case 6:
        letter = "g";
        break;
    default:
        letter = "h"
        break;
    }
    return letter;
};

/*this function and the next deploys a bomb, then after the bomb moves, it explodes in a 3x3 radius*/
export function bombDeployed(color: Color): string {
    /*Checks all the squares that are empty on your side of the board*/
    const empty = squares().filter((sq, i) => !sq.firstChild && onOwnSide(i, color));
    if (empty.length === 0) return "No room on your side.";
    const spot = empty[Math.floor(Math.random() * empty.length)];
    placePiece(spot, Bombs, color);
    return `Bombs arrived for ${color}!`;
}
export function explodeBomb(bombId: number, color: Color): void {
    const enemy: Color = color === "white" ? "black" : "white"; /*I'd prefer if it just eliminated other enemy units*/
    for (const step of bomb_explosion_points) {
        const id = bombId + step;
        if (Math.abs((id % 8) - (bombId % 8)) > 1) continue;   /*for like edge's*/
        const square = document.querySelector<HTMLElement>(`[square-id="${id}"]`); /*find the square that has the id next to the bomb and check if it has an enemy*/
        if (square?.firstElementChild?.firstElementChild?.classList.contains(enemy)) {
            square.innerHTML = "";
        }
    }
}

export function prismBeam(startId: number, prismId: number, prismColor: Color): void {
    const enemy: Color = prismColor === "white" ? "black" : "white";
    const board = squares();
    let isHorizontal = false;
    let step = 0;
    // Have to check if the movement was horizontal or vertical
    const startRow = Math.floor(startId / 8);
    const targetRow = Math.floor(prismId / 8);
    if (startRow === targetRow && prismId != startId) {
        isHorizontal = true;
        step = prismId > startId ? 1 : -1;
    }
    else if ((prismId - startId) % 8 === 0 && prismId != startId) {
        step = prismId > startId ? 8 : -8;
    }
    else {
        return;
    }
    // Found fix, set up a new map for correctly labelled indices.
    const squareById = new Map<number, HTMLElement>();
    for (const sq of board) {
        const id = Number(sq.getAttribute("square-id"));
        if (!Number.isNaN(id)) {
            squareById.set(id, sq);
        }
    }
    let current = prismId + step;
    while (current >= 0 && current < board.length) {
        // Stop before hitting the next row if horizontal movement
        if (isHorizontal && Math.floor(current / 8) !== targetRow) {
            break;
        }
        // Set the board to step from the square behind (depending on direction) the current movement.
        const beamSq = squareById.get(current);
        if (beamSq?.firstElementChild?.firstElementChild?.classList.contains(enemy)) {
            beamSq.innerHTML = "";
        }
        current += step;
    }
}

export function clearCenter(color: Color) : string {
    const enemy: Color = color === "white" ? "black" : "white";
    squares().forEach((sq, i) => {
        const row = Math.floor(i / 8);
        if ((row === 3 || row === 4) && sq?.firstElementChild?.firstElementChild?.classList.contains(enemy)) { /*If theres something there and its at the center*/
            sq.innerHTML = "";
        }
    });
    return `${color} has decimated the center of the board!`;
}

export function pawnToRook(color: Color): string {
    eventRules.pawnsAsRooks[color] = true;
    return `Pawns now act as rooks for ${color}!`;
}

export function sheerChaos(): string {
    for (let n = 0; n < 10; n++){
        const empty = squares().filter((sq, i) => !sq.firstChild); /*get the empty squares on either side*/
        if (empty.length === 0) break;  /*if we can't place anymore keep exitting*/
        const spot = empty[Math.floor(Math.random() * empty.length)];
        const colorDeployed : Color = Math.random() < 0.5? "white" : "black";
        placePiece(spot, Pawn, colorDeployed);
    }
    return `The field is littered with units for each side!`;
}

export function returnToMonkey(color: Color): string {
    squares().forEach(sq => {
        if (sq.firstElementChild?.id === "pawn" && sq.firstElementChild.firstElementChild?.classList.contains(color)){
            placePiece(sq, Monkey, color);
        }    /*If player color, turn pawn into monkey of same color*/
    });
    return `${color} pawns are now monkeys`;
}

export function swapPieces(): string {
    // Find two random indices that are different from each other.
    const full = squares().filter((sq) => sq.firstElementChild !== null);
    const index0 = Math.floor(Math.random() * full.length);
    let index1 = Math.floor(Math.random() * full.length);
    // Keep randomizing until you find two different pieces.
    while (index1 === index0) {
        index1 = Math.floor(Math.random() * full.length)
    }
    const pieceA = full[index1];
    const pieceB = full[index0];
    const board = squares()
    const boardIndexA = board.indexOf(pieceA)
    const boardIndexB = board.indexOf(pieceB)
    // Find the columns and rows of the pieces for return statement
    const rowA = 8 - Math.floor((boardIndexA) / 8);
    const rowB = 8 - Math.floor((boardIndexB) / 8);
    const letterA = findLetter(boardIndexA % 8);
    const letterB = findLetter(boardIndexB % 8);
    // Transfer the pieces on the image board.
    const pieceImgA = pieceA.firstElementChild as HTMLElement | null;
    const pieceImgB = pieceB.firstElementChild as HTMLElement | null;
    if (pieceImgA && pieceImgB) {
        pieceA.appendChild(pieceImgB);
        pieceB.appendChild(pieceImgA);
    }
    return 'Swapped piece at ' + letterA + rowA + " with piece at " + letterB + rowB;
}

// Promote a pawn can make pawns switch to a different color. This is intended.
export function promoteAPawn(): string {
    // grab all squares that are pawns.
    const pawnSquares = squares().filter((sq) => sq.firstElementChild?.id === "pawn");
    if (pawnSquares.length <= 0)
        return "<insert shock emoji> ain't no pawns to promote dawg!"
    const randomIndex = Math.floor(Math.random() * pawnSquares.length);
    const targetSquare = pawnSquares[randomIndex];
    // Soon: Promotions are being limited to base chess ranks,
    // no king upgrades, don't want to confuse winning logic.
    const promotions = ["knight", "rook", "bishop", "queen"];
    const color: Color = Math.random() < 0.5? "white" : "black";
    switch (promotions[Math.floor(Math.random() * promotions.length)]) {
        case "knight":
            placePiece(targetSquare, Knight, color);
            break;
        case "rook":
            placePiece(targetSquare, Rook, color);
            break;
        case "bishop":
            placePiece(targetSquare, Bishop, color);
            break;
        default:
            placePiece(targetSquare, Queen, color);
            break;
    }
    // find the index for return statement.
    const boardIndex = squares().indexOf(pawnSquares[randomIndex]);
    const row = 8 - Math.floor(boardIndex / 8), col = boardIndex % 8;
    return "promoted a pawn at " + findLetter(col) + row;
}

export function TheLastPrism(): string {
    const emptySquares = squares().filter((sq) => !sq.firstChild)
    const spot = emptySquares[Math.floor(Math.random() * emptySquares.length)];
    const color: Color = Math.random() < 0.5? "white" : "black";
    placePiece(spot, LastPrism, color);
    return "The \"LAST PRISM\" has been bestowed upon " + color;
}

// Terra Blade: reskin of The Last Prism
export function BestowTerraBlade(): string {
    const emptySquares = squares().filter((sq) => !sq.firstChild)
    const spot = emptySquares[Math.floor(Math.random() * emptySquares.length)];
    const color: Color = Math.random() < 0.5? "white" : "black";
    placePiece(spot, TerraBlade, color);
    return "The Terra Blade has been bestowed upon " + color + ".";
}

export function Knighting(): string {
    for (let num = 0; num < 10; num++) {
        const emptySquares = squares().filter((sq) => !sq.firstChild)
        if (emptySquares.length <= 0)
            break;
        const spot = emptySquares[Math.floor(Math.random() * emptySquares.length)];
        let color: Color = "white";
        if (num >= 5)
            color = "black";
        placePiece(spot, Knight, color);
    }
    return "The Knights Rush To the field!";
}

export function TacticalNuke(): string {
    const board = squares();
    if (board.length <= 0)
        return "Ain't no squares on this one!";
    const spot = board[Math.floor(Math.random() * board.length)];
    const centerRow = Math.floor(board.indexOf(spot) / 8);
    const centerCol = Math.floor(board.indexOf(spot) % 8);
    const radius = 1;
    for (let sq = 0; sq < board.length; sq++) {
        const row = Math.floor(sq / 8);
        const col = Math.floor(sq % 8);
        const Dist = Math.max(Math.abs(row - centerRow), Math.abs(col - centerCol));
        if (Dist <= radius) {
            board[sq].innerHTML = "";
        }
    }
    return "Tactical Nuke Incoming on " + findLetter(centerCol) + centerRow;
}

// Knightmare: every piece of the activating player except the king becomes a knight
export function knightmare(color: Color): string {
    squares().forEach(sq => {
        const piece = sq.firstElementChild;
        if (piece && piece.id !== "king" && piece.firstElementChild?.classList.contains(color)) {
            placePiece(sq, Knight, color);
        }
    });
    return "Knightmare! All of " + color + " pieces are now knights!";
}

// the list main.ts picks from
export const events = [
    { name: "Cactus Bomb", run: bombDeployed },
    { name: "Pawn to Rooks", run: pawnToRook},
    { name: "Sheer Chaos", run: sheerChaos},
    { name: "Clear the Center", run: clearCenter},
    { name: "mmmm Monkey", run: returnToMonkey},
    { name: "Swap A Piece", run: swapPieces},
    { name: "Promote A Pawn", run: promoteAPawn},
    { name: "THE LAST PRISM", run: TheLastPrism},
    { name: "Knighting", run: Knighting},
    { name: "Tactical Nuke", run: TacticalNuke },
    { name: "Terra Blade", run: BestowTerraBlade },
    { name: "Knightmare", run: knightmare },
];
