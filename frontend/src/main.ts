import "./style.css";
import { King, Queen, Bishop, Knight, Rook, Pawn, Bombs } from "./pieces";
import { events, eventRules, explodeBomb, prismBeam } from "./event";
import eventWeights from "./probabilities.json";
import { compareBoards, placePiece, readBoard, squareIndex, squareName, squarePosition, writeBoard } from "./record/board";
import { replay } from "./record/replay";
import { deleteSavedGame, loadGame, saveGame } from "./record/storage";
import { requireLogin } from "./login";
import type { Color, LogEntry, PieceType } from "./record/types";

// weight of all the events
const totalEventWeight = Object.values(eventWeights).reduce((sum, w) => sum + w, 0);
const gameBoard = document.querySelector<HTMLElement>("#gameboard")!;
const gameOptions = document.querySelector<HTMLElement>("#game-options")!;
const playerDetails = document.querySelector<HTMLElement>("#player")!;
const infoDisplay = document.querySelector<HTMLElement>("#info-display")!;
const err = document.querySelector<HTMLElement>("#err")!;
const width = 8;

let moveCounter = 0;
let playerTurn: "black" | "white" = "white";
/* Every move and chosen event so far, in order. This is what gets saved. */
const gameLog: LogEntry[] = [];
playerDetails.textContent = "white";

const startPieces: string[] = [
    Rook, Knight, Bishop, Queen, King, Bishop, Knight, Rook,
    Pawn, Pawn, Pawn, Pawn, Pawn, Pawn, Pawn, Pawn,
    '', '', '', '', '', '', '', '',
    '', '', '', '', '', '', '', '',
    '', '', '', '', '', '', '', '',
    '', '', '', '', '', '', '', '',
    Pawn, Pawn, Pawn, Pawn, Pawn, Pawn, Pawn, Pawn,
    Rook, Knight, Bishop, Queen, King, Bishop, Knight, Rook,
];

function createBoard(): void {
    startPieces.forEach((startPiece, i) => {
        const square = document.createElement("div");
        square.classList.add("square");
        square.innerHTML = startPiece;

        square.setAttribute("square-id", String(i));
        square.firstElementChild?.setAttribute("draggable", "true");

        const row = Math.floor((63 - i) / 8) + 1;

        if (row % 2 === 0) {
            square.classList.add(i % 2 == 0 ? "beige" : "brown");
        } else {
            square.classList.add(i % 2 == 0 ? "brown" : "beige");
        }

        if (i <= 15) {
            square.firstElementChild?.firstElementChild?.classList.add("black");
        }
        if (i >= 48) {
            square.firstElementChild?.firstElementChild?.classList.add("white");
        }

        gameBoard.append(square);
    });
}

createBoard();
reverseIds();

const allSquares = document.querySelectorAll<HTMLElement>("#gameboard .square");

allSquares.forEach(square => {
    square.addEventListener("dragstart", dragstart);
    square.addEventListener("dragover", dragover);
    square.addEventListener("drop", dragdrop);
});

let startPositionId: string | null = null;
let draggedElement: HTMLElement | null = null;

function occupied(id: number): boolean {
    return !!document.querySelector(`[square-id="${id}"]`)?.firstChild;
}

function dragstart(e: DragEvent): void {
    const target = e.target as HTMLElement;
    startPositionId = target.parentElement!.getAttribute("square-id");
    draggedElement = target;
}

function dragover(e: DragEvent): void {
    e.preventDefault();
}

function dragdrop(e: DragEvent): void {
    e.stopPropagation();
    if (!draggedElement) return;

    // A drop on a piece can land on its inner <svg>/<path>; climb up to the piece (or empty square)
    let target = (e.target as Element).closest<HTMLElement>(".piece, .square")!;
    if (target.classList.contains("square") && target.firstElementChild) {
        target = target.firstElementChild as HTMLElement;
    }
    const correctTurn = draggedElement.firstElementChild!.classList.contains(playerTurn);
    const taken = target.classList.contains("piece");
    const valid = checkIfValid(target);
    const opponentTurn = playerTurn === "white" ? "black" : "white";
    const takenByOpponent = target.firstElementChild?.classList.contains(opponentTurn);

    // Remember the position before anything moves, so the move can be recorded afterwards
    const move: PendingMove = {
        boardBefore: readBoard(),
        fromSquare: draggedElement.parentElement!,
        toSquare: target.closest(".square")!,
        color: playerTurn,
        piece: draggedElement.id as PieceType,
    };

    if (!correctTurn) return;

    if (draggedElement.id === "terrablade") {
        if (!valid || !takenByOpponent) return;
        target.remove();
        finishMove(move);
        return;
    }

    // must check this condition
    if (takenByOpponent && valid) {
        target.parentElement!.append(draggedElement);
        target.remove();
        finishMove(move);
        return;
    }

    if (taken && !takenByOpponent) {
        err.textContent = "Can not go there";
        setTimeout(() => {
            err.textContent = "";
        }, 2000);
        return;
    }

  if (!valid) return;

    // En passant lands on an empty square, so the captured pawn has to be removed separately.
    // Checked before moving, while the game log still shows the opponent's two-square step.
    const enPassantVictim = isEnPassant(Number(move.toSquare.getAttribute("square-id")))
        ? enPassantPawn() : null;
    target.append(draggedElement);
    enPassantVictim?.remove();
    /*the units we add can have abilities so we can check for them here*/
    const unitDraggedName = draggedElement?.id;
    if (draggedElement?.id === 'bombs') {
        const bombId = Number(draggedElement.parentElement!.getAttribute("square-id"));
        explodeBomb(bombId, playerTurn);
    }
    if (draggedElement?.id === 'lastprism') {
        const prismId = Number(draggedElement.parentElement!.getAttribute("square-id"));
        const startId = Number(startPositionId);
        prismBeam(startId, prismId, playerTurn);
    }

    finishMove(move);
}

/* Runs once a piece has landed. A pawn on the last row waits for a promotion choice first. */
function finishMove(move: PendingMove): void {
    const landedId = Number(move.toSquare.getAttribute("square-id"));
    // The moving player's last row is always ids 56-63 (ids flip each turn)
    if (move.piece === "pawn" && landedId >= width * (width - 1)) {
        openPromotionMenu(move);
        return; // endTurn() runs when a piece is picked
    }
    endTurn(move);
}

function endTurn(move: PendingMove): void {
    checkForWin();
    changePlayer();
    recordMove(move);
}

interface PendingMove {
    boardBefore: string;
    fromSquare: Element;
    toSquare: Element;
    color: Color;
    piece: PieceType;
}

/* Call once the move is finished; the board comparison picks up captures and explosions too */
function recordMove(move: PendingMove): void {
    addToLog({
        type: "move",
        color: move.color,
        piece: move.piece,
        from: squareName(squarePosition(move.fromSquare)),
        to: squareName(squarePosition(move.toSquare)),
        changes: compareBoards(move.boardBefore, readBoard()),
    });
}

function addToLog(entry: LogEntry): void {
    gameLog.push(entry);
    saveGame({ entries: gameLog, finalBoard: readBoard() });
}
/*These arrays are all offsets off the original position, i.e if you're on tile 18 and want to move like down or up, you'd add the width or sub the width*/
const STRAIGHT = [width, -width, 1, -1];   /*So since the board is a grid, we can move up/down by the width and left and right by -1 and 1*/
const DIAGONAL = [width + 1, width - 1, -width + 1, -width - 1];
const EIGHT_DIRECTIONS = [width, -width, 1, -1, width + 1, width - 1, -width + 1, -width - 1];

function columnDistance(a: number, b: number): number {
    return Math.abs((a % width) - (b % width));
}

/*So this function is generally for the pieces that can go really long distances like the bishop rook and the queen
I just optimized it here because seriously the original lines were LONG*/
function checkDirections(startId: number, targetId: number, directions: number[]): boolean {
    for (const d of directions) {
        let squareId = startId;
        for (let step = 1; step < width; step++) {
            const next = squareId + d;
            // prevents pieces from wrapping
            if (next < 0 || next >= width * width || columnDistance(squareId, next) > 1) break;
            squareId = next;
            if (squareId === targetId) return true;
            if (occupied(squareId)) break;            /*This means we met another piece on the way to the target id, for pieces that dont allow jumping this fails*/
        }
    }
    return false;                                     // no direction worked
}
/*
 * Pawn rules. Square ids are flipped every turn, so the player moving always has their
 * pawns starting on ids 8-15 and moving towards higher ids (+width = one row forward).
 */
function checkPawnMove(startId: number, targetId: number): boolean {
    const oneForward = startId + width;
    const twoForward = startId + width * 2;
    const column = startId % width;                          // 0 = first column, 7 = last
    const onStartRow = Math.floor(startId / width) === 1;   // pawns start on the second row

    // Forward moves need empty squares: pawns can't capture straight ahead
    if (targetId === oneForward) return !occupied(oneForward);
    if (targetId === twoForward) return onStartRow && !occupied(oneForward) && !occupied(twoForward);

    // Diagonal = one row forward and one column to either side.
    // The column checks stop a pawn on the edge of the board wrapping round to the other side.
    const diagonalLeft = column > 0 && targetId === oneForward - 1;
    const diagonalRight = column < width - 1 && targetId === oneForward + 1;
    if (!diagonalLeft && !diagonalRight) return false;

    // Diagonal moves must capture: a piece on the target square, or a pawn en passant
    return occupied(targetId) || isEnPassant(targetId);
}

/*
 * En passant: if the opponent's last move was a pawn stepping two squares forward,
 * our pawn may capture it as if it had only stepped one. Returns that pawn, or null.
 * Worked out from the game log, so it still works after the page is reloaded.
 */
function enPassantPawn(): HTMLElement | null {
    const lastMove = gameLog.filter(entry => entry.type === "move").at(-1);
    if (lastMove?.type !== "move" || lastMove.piece !== "pawn") return null;

    // Square names look like "e7": the digit is the row, so a two-square step changes it by 2
    const rowsMoved = Math.abs(Number(lastMove.from[1]) - Number(lastMove.to[1]));
    if (rowsMoved !== 2) return null;

    // An event since that move may have removed or replaced the pawn
    const piece = allSquares[squareIndex(lastMove.to)].firstElementChild as HTMLElement | null;
    return piece?.id === "pawn" ? piece : null;
}

/* True if a pawn moving to targetId would be capturing en passant */
function isEnPassant(targetId: number): boolean {
    // Pawns moving like rooks (event) don't capture en passant
    if (draggedElement?.id !== "pawn" || eventRules.pawnsAsRooks[playerTurn]) return false;
    const pawn = enPassantPawn();
    if (!pawn) return false;
    // We land on the square the pawn skipped over, one row behind it from its side
    const pawnId = Number(pawn.parentElement!.getAttribute("square-id"));
    return targetId === pawnId + width;
}

function checkIfValid(target: HTMLElement): boolean {
    const targetId = Number(target.getAttribute('square-id')) || Number(target.parentElement?.getAttribute('square-id'));
    const startId = Number(startPositionId);
    const piece = draggedElement!.id
    console.log(startId, targetId, piece)

    switch (piece) {
        case 'pawn':
            // The "pawns to rooks" event lets this player's pawns move like rooks
            if (eventRules.pawnsAsRooks[playerTurn]) {
                return checkDirections(startId, targetId, STRAIGHT);
            }
            return checkPawnMove(startId, targetId);
        case 'knight':
            if (
                startId + width * 2 + 1 === targetId ||
                startId + width * 2 - 1 === targetId ||
                startId + width - 2 === targetId ||
                startId + width + 2 === targetId ||
                startId - width * 2 + 1 === targetId ||
                startId - width * 2 - 1 === targetId ||
                startId - width + 2 === targetId ||
                startId - width - 2 === targetId
            ) {
                return true
            }
            break;

                    case 'bishop':
                        return checkDirections(startId, targetId, DIAGONAL);
                    case 'terrablade': /* fall through to rook movement*/
                    case 'lastprism': /* fall through to rook movement*/
                    case 'rook':
                        return checkDirections(startId, targetId, STRAIGHT);
                    case 'queen':
                       return checkDirections(startId, targetId, EIGHT_DIRECTIONS);
                    case 'monkey': /*fall through to king movement*/
                    case 'bombs': /*fall through to king movement*/
                    case 'king':
                        if (
                startId + 1 === targetId ||
                startId - 1 === targetId ||
                startId + width === targetId ||
                startId + width + 1 === targetId ||
                startId + width - 1 === targetId ||
                startId - width === targetId ||
                startId - width + 1 === targetId ||
                startId - width - 1 === targetId
            ) {
                return true
            }
            break;
        default:
            break;
    }
    return false;
}

function changePlayer(): void {
  moveCounter++
  if (moveCounter % 5 == 0) {
    showOptions();
    moveCounter = 0;
  }
    if (playerTurn === "black") {
        reverseIds();
        playerTurn = "white";
        playerDetails.textContent = "white";
    } else {
        revertIds();
        playerTurn = "black";
        playerDetails.textContent = "black";
    }
}

function reverseIds(): void {
    const squares = document.querySelectorAll<HTMLElement>("#gameboard .square");
    squares.forEach((square, i) => {
        square.setAttribute("square-id", String(width * width - 1 - i));
    });
}

function revertIds(): void {
    const squares = document.querySelectorAll<HTMLElement>("#gameboard .square");
    squares.forEach((square, i) => {
        square.setAttribute("square-id", String(i));
    });
}

function checkForWin(): boolean {
    const kings = Array.from(document.querySelectorAll<HTMLElement>("#king"));
    let over = false;
    if (!kings.some(king => king.firstElementChild?.classList.contains("white"))) {
        infoDisplay.innerHTML = "Black Player Wins!";
        over = true;
    }
    if (!kings.some(king => king.firstElementChild?.classList.contains("black"))) {
        infoDisplay.innerHTML = "White Player Wins!";
        over = true;
    }
    if (over) {
        document.querySelectorAll<HTMLElement>(".square").forEach(square =>
            square.firstElementChild?.setAttribute("draggable", "false"));
    }
    return over;
}

//Added variables that werent in the original
let optionsOpen = false;
const option1 = document.querySelector<HTMLButtonElement>("#option1")!;
const option2 = document.querySelector<HTMLButtonElement>("#option2")!;
const option3 = document.querySelector<HTMLButtonElement>("#option3")!;
const optionButtons = [option1, option2, option3];

// picks an event accounting for weight
function pickEvent() {
    const roll = Math.random() * totalEventWeight;
    let runningWeight = 0;
    for (const [name, weight] of Object.entries(eventWeights)) {
        runningWeight += weight;
        if (runningWeight > roll) {
            return events.find(ev => ev.name === name)!;
        }
    }
    return events[events.length - 1];
}

//Added functions that werent in original
function showOptions(): void {
    if (checkForWin()) return; /*If theres a win, you dont want to show the thing anyways*/
    gameOptions.classList.add("visible");
    const picks: typeof events = [];
    while (picks.length < optionButtons.length) {
    const ev = pickEvent();
    if (!picks.includes(ev)) picks.push(ev);
    }

    optionButtons.forEach((button, i) => {
        const ev = picks[i];
        if (!ev) {                       // fewer events than buttons: hide the extra one
            button.style.display = "none";
            return;
        }
        button.style.display = "";
        button.textContent = ev.name;
        // onclick (not addEventListener) so each showing replaces the old handler
        button.onclick = () => {
            // changePlayer() has already flipped the turn by the time a button is clicked,
            // so playerTurn here is the player who is about to move
            const boardBefore = readBoard();
            infoDisplay.textContent = ev.run(playerTurn);
            hideOptions();
            checkForWin();               // an event might have removed a king
            recordEvent(ev.name, boardBefore);
        };
    });

    gameOptions.classList.add("visible");
    optionsOpen = true;
}

/* Saves what the event did, not how: random results (e.g. bomb squares) are kept as board changes */
function recordEvent(name: string, boardBefore: string): void {
    addToLog({
        type: "event",
        color: playerTurn,
        name,
        changes: compareBoards(boardBefore, readBoard()),
        rules: structuredClone(eventRules),
    });
}

function hideOptions(): void {
    optionsOpen = false;
    gameOptions.classList.remove("visible");
}

/* Pawn promotion */

const promotionMenu = document.querySelector<HTMLElement>("#promotion-menu")!;
/* The pawn move waiting for a piece to be picked; null while the menu is closed */
let promotionMove: PendingMove | null = null;

function openPromotionMenu(move: PendingMove): void {
    promotionMove = move;
    promotionMenu.hidden = false;
}

// One listener for every button: each button's data-piece attribute names the piece it makes
promotionMenu.addEventListener("click", e => {
    const button = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!button || !promotionMove) return;

    const move = promotionMove;
    promotionMove = null;
    promotionMenu.hidden = true;

    // Swap the pawn for the chosen piece, in the same colour
    placePiece(move.toSquare, button.dataset.piece as PieceType, move.color);
    endTurn(move);
});

/*Basically, this is like, if the selection menu is open, then you can't move any of your pieces*/
gameBoard.addEventListener("dragstart", e => {
    if (optionsOpen || promotionMove) {
        e.preventDefault();
        e.stopPropagation();
    }
}, true);

/* Saved game: restore it on page load (the game is saved after every move and event) */

async function restoreSavedGame(): Promise<void> {
    const saved = await loadGame();
    if (!saved) return;

    const start = { board: readBoard(), rules: structuredClone(eventRules) };
    let state;
    try {
        state = replay(start, saved.entries);
    } catch {
        state = null;
    }
    if (!state || state.board !== saved.finalBoard) {
        console.warn("The saved game could not be replayed, starting a new game instead.");
        await deleteSavedGame();
        return;
    }

    writeBoard(state.board);
    Object.assign(eventRules, state.rules);
    gameLog.push(...saved.entries);

    // Turn and event timing follow from the number of moves played
    const movesPlayed = saved.entries.filter(entry => entry.type === "move").length;
    moveCounter = movesPlayed % 5;
    if (movesPlayed % 2 === 1) {
        revertIds();
        playerTurn = "black";
        playerDetails.textContent = "black";
    }

    // The game was closed while the event menu was open
    const eventPending = movesPlayed > 0 && moveCounter === 0 && gameLog.at(-1)?.type === "move";
    if (eventPending) {
        showOptions();
    } else {
        checkForWin();
    }
}

/* With Cognito configured, the player signs in first and the game loads from their account */
void requireLogin().then(restoreSavedGame);

document.querySelector<HTMLButtonElement>("#new-game")!.addEventListener("click", async () => {
    if (!confirm("Start a new game? The current game will be lost.")) return;
    await deleteSavedGame();
    location.reload();
});
