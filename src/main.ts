import type { Card, GameState, Suit } from "./model.js";
import { createInitialState } from "./model.js";
import {
  canMoveToFoundation,
  canMoveToTableau,
  isFoundationComplete,
  isValidTableauStack,
} from "./rules.js";
import {
  createCardElement,
  renderGame,
  type GameLogEntry,
  type Milestone,
  type Selection,
  type UiState,
  type UiStats,
} from "./ui.js";

type PendingDrag = {
  selection: Selection;
  cards: Card[];
  sourceEls: HTMLElement[];
  originEl: HTMLElement;
  startX: number;
  startY: number;
};

type DragState = PendingDrag & {
  dragEl: HTMLDivElement;
  offsetX: number;
  offsetY: number;
};

type StatsStore = {
  wins: number;
  losses: number;
  gamesPlayed: number;
  bestScore: number;
  totalScore: number;
  streak: number;
  history: GameLogEntry[];
};

const STATS_KEY = "klondikeStats";
const PLAYER_KEY = "klondikePlayer";

const SCORE_TABLEAU = 5;
const SCORE_FOUNDATION = 10;
const SCORE_FLIP = 5;
const SCORE_WIN_BONUS = 100;

let state: GameState;
let selection: Selection | null = null;
let rootEl: HTMLElement | null = null;
let pendingDrag: PendingDrag | null = null;
let dragState: DragState | null = null;
let suppressNextClick = false;

let playerName: string | null = null;
let score = 0;
let moves = 0;
let gameActive = true;
let gameResult: "win" | "loss" | null = null;
let activePanel: "none" | "stats" | "help" = "none";
let stats: StatsStore = loadStats();

function defaultStats(): StatsStore {
  return {
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    bestScore: 0,
    totalScore: 0,
    streak: 0,
    history: [],
  };
}

function loadStats(): StatsStore {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) {
      return defaultStats();
    }
    const parsed = JSON.parse(raw) as StatsStore;
    return {
      ...defaultStats(),
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return defaultStats();
  }
}

function saveStats(): void {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

function loadPlayerName(): string | null {
  const stored = localStorage.getItem(PLAYER_KEY);
  if (!stored) {
    return null;
  }
  return stored.trim() || null;
}

function savePlayerName(name: string): void {
  localStorage.setItem(PLAYER_KEY, name.trim());
}

function getWasteTop(): Card | undefined {
  return state.waste[state.waste.length - 1];
}

function buildMilestones(): Milestone[] {
  return [
    { label: "First win", achieved: stats.wins >= 1 },
    { label: "5 wins", achieved: stats.wins >= 5 },
    { label: "10 wins", achieved: stats.wins >= 10 },
    { label: "First loss", achieved: stats.losses >= 1 },
    { label: "10 losses", achieved: stats.losses >= 10 },
    { label: "25 games played", achieved: stats.gamesPlayed >= 25 },
    { label: "High score 200+", achieved: stats.bestScore >= 200 },
  ];
}

function buildUiStats(): UiStats {
  const winRate = stats.gamesPlayed
    ? Math.round((stats.wins / stats.gamesPlayed) * 100)
    : 0;
  return {
    wins: stats.wins,
    losses: stats.losses,
    gamesPlayed: stats.gamesPlayed,
    winRate,
    bestScore: stats.bestScore,
    totalScore: stats.totalScore,
    streak: stats.streak,
  };
}

function buildUiState(): UiState {
  return {
    playerName,
    score,
    moves,
    gameActive,
    gameResult,
    activePanel,
    stats: buildUiStats(),
    history: stats.history.slice(0, 6),
    milestones: buildMilestones(),
  };
}

function render(): void {
  if (!rootEl) {
    return;
  }
  renderGame(state, rootEl, selection, buildUiState());
}

function resetGameState(): void {
  state = createInitialState();
  selection = null;
  pendingDrag = null;
  if (dragState) {
    dragState.dragEl.remove();
    dragState = null;
  }
  suppressNextClick = false;
  score = 0;
  moves = 0;
  gameActive = true;
  gameResult = null;
  activePanel = "none";
}

function startNewGame(): void {
  resetGameState();
  render();
}

function endGame(result: "win" | "loss"): void {
  if (!gameActive) {
    return;
  }

  gameActive = false;
  gameResult = result;

  stats.gamesPlayed += 1;
  if (result === "win") {
    stats.wins += 1;
    stats.streak = Math.max(stats.streak + 1, 1);
  } else {
    stats.losses += 1;
    stats.streak = 0;
  }

  stats.bestScore = Math.max(stats.bestScore, score);
  stats.totalScore += score;

  const entry: GameLogEntry = {
    date: new Date().toLocaleDateString(),
    result,
    score,
    moves,
  };
  stats.history.unshift(entry);
  stats.history = stats.history.slice(0, 10);

  saveStats();
  render();
}

function addScore(points: number): void {
  score += points;
}

function incrementMoves(): void {
  moves += 1;
}

function clearSelection(): void {
  if (selection) {
    selection = null;
    render();
  }
}

function flipTopIfNeeded(columnIndex: number): void {
  const column = state.tableau[columnIndex];
  const top = column[column.length - 1];
  if (top && !top.faceUp) {
    top.faceUp = true;
    addScore(SCORE_FLIP);
  }
}

function checkForWin(): void {
  const suits: Suit[] = ["hearts", "diamonds", "clubs", "spades"];
  const complete = suits.every((suit) => isFoundationComplete(state.foundations[suit]));
  if (complete) {
    addScore(SCORE_WIN_BONUS);
    endGame("win");
  }
}

function drawFromStock(): void {
  if (!gameActive) {
    return;
  }

  if (state.stock.length > 0) {
    const card = state.stock.pop();
    if (!card) {
      return;
    }
    card.faceUp = true;
    state.waste.push(card);
    selection = null;
    incrementMoves();
    render();
    return;
  }

  if (state.waste.length > 0) {
    const recycled = state.waste.splice(0).reverse();
    recycled.forEach((card) => {
      card.faceUp = false;
    });
    state.stock.push(...recycled);
    selection = null;
    incrementMoves();
    render();
  }
}

function selectWaste(): void {
  if (!gameActive) {
    return;
  }

  if (state.waste.length === 0) {
    clearSelection();
    return;
  }

  if (selection?.type === "waste") {
    clearSelection();
    return;
  }

  selection = { type: "waste" };
  render();
}

function tryMoveSelectionToTableau(targetColumnIndex: number): boolean {
  if (!selection || !gameActive) {
    return false;
  }

  const targetColumn = state.tableau[targetColumnIndex];
  let movingCards: Card[] = [];

  if (selection.type === "waste") {
    const card = getWasteTop();
    if (!card) {
      return false;
    }
    movingCards = [card];
  } else {
    if (selection.column === targetColumnIndex) {
      return false;
    }
    const sourceColumn = state.tableau[selection.column];
    movingCards = sourceColumn.slice(selection.index);
    if (!isValidTableauStack(movingCards)) {
      return false;
    }
  }

  if (!canMoveToTableau(movingCards[0], targetColumn)) {
    return false;
  }

  if (selection.type === "waste") {
    state.waste.pop();
  } else {
    const sourceColumn = state.tableau[selection.column];
    sourceColumn.splice(selection.index);
    flipTopIfNeeded(selection.column);
  }

  targetColumn.push(...movingCards);
  selection = null;
  addScore(SCORE_TABLEAU);
  incrementMoves();
  render();
  return true;
}

function tryMoveSelectionToFoundation(suit: Suit): boolean {
  if (!selection || !gameActive) {
    return false;
  }

  const foundation = state.foundations[suit];
  let card: Card | undefined;

  if (selection.type === "waste") {
    card = getWasteTop();
  } else {
    const sourceColumn = state.tableau[selection.column];
    if (selection.index !== sourceColumn.length - 1) {
      return false;
    }
    card = sourceColumn[sourceColumn.length - 1];
  }

  if (!card || !canMoveToFoundation(card, foundation)) {
    return false;
  }

  if (selection.type === "waste") {
    state.waste.pop();
  } else {
    const sourceColumn = state.tableau[selection.column];
    sourceColumn.pop();
    flipTopIfNeeded(selection.column);
  }

  foundation.push(card);
  selection = null;
  addScore(SCORE_FOUNDATION);
  incrementMoves();
  render();
  checkForWin();
  return true;
}

function tryAutoMoveTableauCardToFoundation(
  columnIndex: number,
  cardIndex: number,
): boolean {
  if (!gameActive) {
    return false;
  }

  const column = state.tableau[columnIndex];
  if (cardIndex !== column.length - 1) {
    return false;
  }

  const card = column[cardIndex];
  if (!card || !card.faceUp) {
    return false;
  }

  const foundation = state.foundations[card.suit];
  if (!canMoveToFoundation(card, foundation)) {
    return false;
  }

  column.pop();
  flipTopIfNeeded(columnIndex);
  foundation.push(card);
  selection = null;
  addScore(SCORE_FOUNDATION);
  incrementMoves();
  render();
  checkForWin();
  return true;
}

function tryAutoMoveWasteToFoundation(): boolean {
  if (!gameActive) {
    return false;
  }

  const card = getWasteTop();
  if (!card || !card.faceUp) {
    return false;
  }

  const foundation = state.foundations[card.suit];
  if (!canMoveToFoundation(card, foundation)) {
    return false;
  }

  state.waste.pop();
  foundation.push(card);
  selection = null;
  addScore(SCORE_FOUNDATION);
  incrementMoves();
  render();
  checkForWin();
  return true;
}

function handleTableauCardClick(columnIndex: number, cardIndex: number): void {
  if (!gameActive) {
    return;
  }

  const column = state.tableau[columnIndex];
  const card = column[cardIndex];
  if (!card) {
    return;
  }

  if (!card.faceUp) {
    if (cardIndex === column.length - 1) {
      card.faceUp = true;
      selection = null;
      addScore(SCORE_FLIP);
      incrementMoves();
      render();
    }
    return;
  }

  if (selection && selection.type !== "tableau") {
    if (tryMoveSelectionToTableau(columnIndex)) {
      return;
    }
  }

  if (
    selection?.type === "tableau" &&
    selection.column !== columnIndex &&
    tryMoveSelectionToTableau(columnIndex)
  ) {
    return;
  }

  if (
    selection?.type === "tableau" &&
    selection.column === columnIndex &&
    selection.index === cardIndex
  ) {
    clearSelection();
    return;
  }

  const stack = column.slice(cardIndex);
  if (!isValidTableauStack(stack)) {
    return;
  }

  selection = { type: "tableau", column: columnIndex, index: cardIndex };
  render();
}

function handleTableauColumnClick(columnIndex: number): void {
  if (selection && tryMoveSelectionToTableau(columnIndex)) {
    return;
  }
}

function handleFoundationClick(suit: Suit): void {
  if (selection && tryMoveSelectionToFoundation(suit)) {
    return;
  }
}

function getStackGapPx(): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(
    "--stack-gap",
  );
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 18;
}

function createDragLayer(cards: Card[], width: number, height: number): HTMLDivElement {
  const dragEl = document.createElement("div");
  dragEl.className = "drag-layer";
  dragEl.style.width = `${width}px`;
  dragEl.style.height = `${height}px`;

  const gap = getStackGapPx();

  cards.forEach((card, index) => {
    const cardEl = createCardElement({ ...card, faceUp: true });
    cardEl.style.position = "absolute";
    cardEl.style.left = "0px";
    cardEl.style.top = `${index * gap}px`;
    dragEl.appendChild(cardEl);
  });

  return dragEl;
}

function getCardsForSelection(nextSelection: Selection): Card[] | null {
  if (nextSelection.type === "waste") {
    const card = getWasteTop();
    if (!card || !card.faceUp) {
      return null;
    }
    return [card];
  }

  const column = state.tableau[nextSelection.column];
  const stack = column.slice(nextSelection.index);
  if (stack.length === 0 || !stack[0].faceUp) {
    return null;
  }

  if (!isValidTableauStack(stack)) {
    return null;
  }

  return stack;
}

function startDrag(
  nextSelection: Selection,
  cards: Card[],
  originEl: HTMLElement,
  sourceEls: HTMLElement[],
  clientX: number,
  clientY: number,
): void {
  const rect = originEl.getBoundingClientRect();
  const gap = getStackGapPx();
  const totalHeight = rect.height + gap * Math.max(cards.length - 1, 0);

  const dragEl = createDragLayer(cards, rect.width, totalHeight);
  dragEl.style.position = "fixed";
  dragEl.style.pointerEvents = "none";
  dragEl.style.zIndex = "1000";
  document.body.appendChild(dragEl);

  sourceEls.forEach((el) => el.classList.add("dragging"));

  dragState = {
    selection: nextSelection,
    cards,
    sourceEls,
    originEl,
    startX: clientX,
    startY: clientY,
    dragEl,
    offsetX: clientX - rect.left,
    offsetY: clientY - rect.top,
  };

  pendingDrag = null;
  updateDragPosition(clientX, clientY);
}

function updateDragPosition(clientX: number, clientY: number): void {
  if (!dragState) {
    return;
  }

  dragState.dragEl.style.left = `${clientX - dragState.offsetX}px`;
  dragState.dragEl.style.top = `${clientY - dragState.offsetY}px`;
}

function cleanupDrag(): void {
  if (!dragState) {
    return;
  }

  dragState.sourceEls.forEach((el) => el.classList.remove("dragging"));
  dragState.dragEl.remove();
  dragState = null;
}

function finishDrag(clientX: number, clientY: number): void {
  if (!dragState) {
    return;
  }

  const dropTarget = document.elementFromPoint(clientX, clientY) as
    | HTMLElement
    | null;
  const dragSelection = dragState.selection;

  cleanupDrag();

  if (!dropTarget) {
    selection = null;
    render();
    return;
  }

  selection = dragSelection;
  let moved = false;

  const foundationEl = dropTarget.closest('[data-pile="foundation"]') as
    | HTMLElement
    | null;
  if (foundationEl) {
    const suit = foundationEl.dataset.suit as Suit | undefined;
    if (suit) {
      moved = tryMoveSelectionToFoundation(suit);
    }
  }

  if (!moved) {
    const tableauEl = dropTarget.closest('[data-pile="tableau"]') as
      | HTMLElement
      | null;
    if (tableauEl) {
      const columnIndex = Number(tableauEl.dataset.column);
      if (!Number.isNaN(columnIndex)) {
        moved = tryMoveSelectionToTableau(columnIndex);
      }
    }
  }

  if (!moved) {
    selection = null;
    render();
  }
}

function handlePointerDown(event: PointerEvent): void {
  if (!rootEl || !gameActive || !playerName) {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (!target) {
    return;
  }

  if (pendingDrag || dragState) {
    return;
  }

  const tableauCardEl = target.closest(".tableau-column .card") as
    | HTMLElement
    | null;
  if (tableauCardEl) {
    const columnEl = tableauCardEl.closest('[data-pile="tableau"]') as
      | HTMLElement
      | null;
    if (!columnEl) {
      return;
    }

    const columnIndex = Number(columnEl.dataset.column);
    const cardIndex = Number(tableauCardEl.dataset.index);
    if (Number.isNaN(columnIndex) || Number.isNaN(cardIndex)) {
      return;
    }

    const nextSelection: Selection = {
      type: "tableau",
      column: columnIndex,
      index: cardIndex,
    };

    const cards = getCardsForSelection(nextSelection);
    if (!cards) {
      return;
    }

    const cardEls = Array.from(columnEl.querySelectorAll(".card")) as
      HTMLElement[];
    const sourceEls = cardEls.slice(cardIndex);

    pendingDrag = {
      selection: nextSelection,
      cards,
      sourceEls,
      originEl: tableauCardEl,
      startX: event.clientX,
      startY: event.clientY,
    };

    event.preventDefault();
    return;
  }

  const wasteEl = target.closest('[data-pile="waste"]') as HTMLElement | null;
  if (wasteEl) {
    const cardEl = wasteEl.querySelector(".card") as HTMLElement | null;
    if (!cardEl || state.waste.length === 0) {
      return;
    }

    const nextSelection: Selection = { type: "waste" };
    const cards = getCardsForSelection(nextSelection);
    if (!cards) {
      return;
    }

    pendingDrag = {
      selection: nextSelection,
      cards,
      sourceEls: [cardEl],
      originEl: cardEl,
      startX: event.clientX,
      startY: event.clientY,
    };

    event.preventDefault();
  }
}

function handlePointerMove(event: PointerEvent): void {
  if (dragState) {
    updateDragPosition(event.clientX, event.clientY);
    return;
  }

  if (!pendingDrag) {
    return;
  }

  const dx = event.clientX - pendingDrag.startX;
  const dy = event.clientY - pendingDrag.startY;
  if (Math.hypot(dx, dy) < 6) {
    return;
  }

  startDrag(
    pendingDrag.selection,
    pendingDrag.cards,
    pendingDrag.originEl,
    pendingDrag.sourceEls,
    event.clientX,
    event.clientY,
  );
}

function handlePointerUp(event: PointerEvent): void {
  if (dragState) {
    suppressNextClick = true;
    finishDrag(event.clientX, event.clientY);
    return;
  }

  pendingDrag = null;
}

function handleDoubleClick(event: MouseEvent): void {
  if (!playerName || !gameActive || dragState || pendingDrag) {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (!target) {
    return;
  }

  const tableauCardEl = target.closest(".tableau-column .card") as
    | HTMLElement
    | null;
  const tableauColumnEl = target.closest('[data-pile="tableau"]') as
    | HTMLElement
    | null;

  if (tableauCardEl && tableauColumnEl) {
    const columnIndex = Number(tableauColumnEl.dataset.column);
    const cardIndex = Number(tableauCardEl.dataset.index);
    if (!Number.isNaN(columnIndex) && !Number.isNaN(cardIndex)) {
      tryAutoMoveTableauCardToFoundation(columnIndex, cardIndex);
    }
  }
}

function handleClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target) {
    return;
  }

  const actionEl = target.closest("[data-action]") as HTMLElement | null;
  if (actionEl) {
    const action = actionEl.dataset.action;
    if (action === "new-game") {
      startNewGame();
      return;
    }

    if (action === "stop-game") {
      if (gameActive) {
        endGame("loss");
      }
      return;
    }

    if (action === "toggle-panel") {
      const panel = actionEl.dataset.panel as
        | "none"
        | "stats"
        | "help"
        | undefined;
      activePanel = panel ?? "none";
      render();
      return;
    }

    if (action === "save-name") {
      const input = rootEl?.querySelector(
        '[data-role="player-input"]',
      ) as HTMLInputElement | null;
      if (input && input.value.trim()) {
        playerName = input.value.trim();
        savePlayerName(playerName);
        render();
      }
      return;
    }
  }

  if (!playerName) {
    return;
  }

  if (event.detail >= 2) {
    const tableauCardEl = target.closest(".tableau-column .card") as
      | HTMLElement
      | null;
    const tableauColumnEl = target.closest('[data-pile="tableau"]') as
      | HTMLElement
      | null;

    if (tableauCardEl && tableauColumnEl) {
      const columnIndex = Number(tableauColumnEl.dataset.column);
      const cardIndex = Number(tableauCardEl.dataset.index);
      if (!Number.isNaN(columnIndex) && !Number.isNaN(cardIndex)) {
        if (tryAutoMoveTableauCardToFoundation(columnIndex, cardIndex)) {
          return;
        }
      }
    }

    const wasteEl = target.closest('[data-pile="waste"]');
    if (wasteEl) {
      if (tryAutoMoveWasteToFoundation()) {
        return;
      }
    }
  }

  if (suppressNextClick) {
    suppressNextClick = false;
    return;
  }

  const stockEl = target.closest('[data-pile="stock"]');
  if (stockEl) {
    drawFromStock();
    return;
  }

  const wasteEl = target.closest('[data-pile="waste"]');
  if (wasteEl) {
    selectWaste();
    return;
  }

  const foundationEl = target.closest('[data-pile="foundation"]') as
    | HTMLElement
    | null;
  if (foundationEl) {
    const suit = foundationEl.dataset.suit as Suit | undefined;
    if (suit) {
      handleFoundationClick(suit);
    }
    return;
  }

  const tableauCardEl = target.closest(".tableau-column .card") as
    | HTMLElement
    | null;
  const tableauColumnEl = target.closest('[data-pile="tableau"]') as
    | HTMLElement
    | null;

  if (tableauCardEl && tableauColumnEl) {
    const columnIndex = Number(tableauColumnEl.dataset.column);
    const cardIndex = Number(tableauCardEl.dataset.index);
    if (!Number.isNaN(columnIndex) && !Number.isNaN(cardIndex)) {
      handleTableauCardClick(columnIndex, cardIndex);
    }
    return;
  }

  if (tableauColumnEl) {
    const columnIndex = Number(tableauColumnEl.dataset.column);
    if (!Number.isNaN(columnIndex)) {
      handleTableauColumnClick(columnIndex);
    }
    return;
  }

  clearSelection();
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key !== "Enter") {
    return;
  }

  const target = event.target as HTMLElement | null;
  if (!target || target.dataset.role !== "player-input") {
    return;
  }

  event.preventDefault();
  const input = target as HTMLInputElement;
  if (input.value.trim()) {
    playerName = input.value.trim();
    savePlayerName(playerName);
    render();
  }
}

function bootstrap(): void {
  rootEl = document.getElementById("game");
  if (!rootEl) {
    throw new Error("Missing #game root element");
  }

  playerName = loadPlayerName();
  resetGameState();
  render();

  rootEl.addEventListener("click", handleClick);
  rootEl.addEventListener("dblclick", handleDoubleClick);
  rootEl.addEventListener("pointerdown", handlePointerDown);
  rootEl.addEventListener("keydown", handleKeyDown);
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);
  window.addEventListener("pointercancel", handlePointerUp);
}

window.addEventListener("DOMContentLoaded", bootstrap);
