import { Pawn, Bombs, Queen, Rook, Bishop, Monkey } from "./pieces";

type Color = "black" | "white";

/*This sets the condition if the person's pawns should act as rooks or not */
export const isPawnsAsRooks: Record<Color, boolean> = { white: false, black: false };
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
    isPawnsAsRooks[color] = true;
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
// the list main.ts picks from
export const events = [
    { name: "Cactus Bomb", run: bombDeployed },
    { name: "Pawn to Rooks", run: pawnToRook},
    { name: "Sheer Chaos", run: sheerChaos},
    { name: "Clear the Center", run: clearCenter},
    { name: "mmmm Monkey", run: returnToMonkey},
];