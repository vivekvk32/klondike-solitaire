import type { Card, GameState, Suit } from "./model.js";

const suitSymbols: Record<Suit, string> = {
  hearts: "\u2665",
  diamonds: "\u2666",
  clubs: "\u2663",
  spades: "\u2660",
};

const suitColors: Record<Suit, "red" | "black"> = {
  hearts: "red",
  diamonds: "red",
  clubs: "black",
  spades: "black",
};

export type Selection =
  | { type: "waste" }
  | { type: "tableau"; column: number; index: number };

export type GameLogEntry = {
  date: string;
  result: "win" | "loss";
  score: number;
  moves: number;
};

export type Milestone = {
  label: string;
  achieved: boolean;
};

export type UiStats = {
  wins: number;
  losses: number;
  gamesPlayed: number;
  winRate: number;
  bestScore: number;
  totalScore: number;
  streak: number;
};

export type UiState = {
  playerName: string | null;
  score: number;
  moves: number;
  gameActive: boolean;
  gameResult: "win" | "loss" | null;
  activePanel: "none" | "stats" | "help";
  stats: UiStats;
  history: GameLogEntry[];
  milestones: Milestone[];
};

export function createCardElement(
  card: Card,
  isSelected = false,
): HTMLDivElement {
  const cardEl = document.createElement("div");
  cardEl.className = "card";
  cardEl.dataset.cardId = card.id;

  if (isSelected) {
    cardEl.classList.add("selected");
  }

  if (!card.faceUp) {
    cardEl.classList.add("back");
    return cardEl;
  }

  const colorClass = suitColors[card.suit];
  cardEl.classList.add("face", colorClass);

  const symbol = suitSymbols[card.suit];

  const cornerTop = document.createElement("div");
  cornerTop.className = "card-corner";
  cornerTop.innerHTML = `<div class="rank">${card.rank}</div><div class="suit">${symbol}</div>`;

  const cornerBottom = document.createElement("div");
  cornerBottom.className = "card-corner bottom";
  cornerBottom.innerHTML = `<div class="rank">${card.rank}</div><div class="suit">${symbol}</div>`;

  const center = document.createElement("div");
  center.className = "card-center";
  center.textContent = symbol;

  cardEl.append(cornerTop, center, cornerBottom);
  return cardEl;
}

function renderPile(
  container: HTMLElement,
  label: string,
  topCard?: Card,
  forceBack = false,
  isSelected = false,
): void {
  container.replaceChildren();

  if (!topCard) {
    const placeholder = document.createElement("div");
    placeholder.className = "placeholder-card";

    const labelEl = document.createElement("span");
    labelEl.className = "pile-label";
    labelEl.textContent = label;

    placeholder.appendChild(labelEl);
    container.appendChild(placeholder);
    return;
  }

  const cardToRender = forceBack ? { ...topCard, faceUp: false } : topCard;
  container.appendChild(createCardElement(cardToRender, isSelected));
}

function buildHud(uiState: UiState): HTMLElement {
  const hud = document.createElement("section");
  hud.className = "hud";

  hud.innerHTML = `
    <div class="hud-left">
      <div class="player-block">
        <span class="player-label">Player</span>
        <span class="player-name"></span>
      </div>
      <div class="scoreboard">
        <div class="score-item">
          <span class="label">Score</span>
          <span class="value" data-field="score"></span>
        </div>
        <div class="score-item">
          <span class="label">Moves</span>
          <span class="value" data-field="moves"></span>
        </div>
        <div class="score-item">
          <span class="label">Status</span>
          <span class="value" data-field="status"></span>
        </div>
      </div>
    </div>
    <div class="hud-actions">
      <button class="btn" data-action="new-game">New Game</button>
      <button class="btn" data-action="stop-game">Stop Game</button>
      <button class="btn" data-action="toggle-panel" data-panel="stats">Stats</button>
      <button class="btn" data-action="toggle-panel" data-panel="help">Explainer</button>
    </div>
  `;

  const nameEl = hud.querySelector(".player-name") as HTMLElement | null;
  if (nameEl) {
    nameEl.textContent = uiState.playerName ?? "Guest";
  }

  const scoreEl = hud.querySelector('[data-field="score"]') as
    | HTMLElement
    | null;
  if (scoreEl) {
    scoreEl.textContent = uiState.score.toString();
  }

  const movesEl = hud.querySelector('[data-field="moves"]') as
    | HTMLElement
    | null;
  if (movesEl) {
    movesEl.textContent = uiState.moves.toString();
  }

  const statusEl = hud.querySelector('[data-field="status"]') as
    | HTMLElement
    | null;
  if (statusEl) {
    if (uiState.gameActive) {
      statusEl.textContent = "In play";
    } else if (uiState.gameResult === "win") {
      statusEl.textContent = "You won";
    } else {
      statusEl.textContent = "Stopped";
    }
  }

  return hud;
}

function buildStatsPanel(uiState: UiState): HTMLElement {
  const panel = document.createElement("section");
  panel.className = "panel stats-panel";
  panel.dataset.panel = "stats";
  if (uiState.activePanel !== "stats") {
    panel.classList.add("hidden");
  }

  const statsGrid = document.createElement("div");
  statsGrid.className = "stats-grid";

  const statsEntries: Array<[string, string]> = [
    ["Wins", uiState.stats.wins.toString()],
    ["Losses", uiState.stats.losses.toString()],
    ["Win rate", `${uiState.stats.winRate}%`],
    ["Best score", uiState.stats.bestScore.toString()],
    ["Total score", uiState.stats.totalScore.toString()],
    ["Streak", uiState.stats.streak.toString()],
  ];

  statsEntries.forEach(([label, value]) => {
    const item = document.createElement("div");
    item.className = "stats-item";
    const labelEl = document.createElement("span");
    labelEl.className = "label";
    labelEl.textContent = label;
    const valueEl = document.createElement("span");
    valueEl.className = "value";
    valueEl.textContent = value;
    item.append(labelEl, valueEl);
    statsGrid.appendChild(item);
  });

  const milestones = document.createElement("div");
  milestones.className = "milestones";
  const milestoneTitle = document.createElement("h3");
  milestoneTitle.textContent = "Milestones";
  milestones.appendChild(milestoneTitle);

  const milestoneList = document.createElement("ul");
  milestoneList.className = "milestone-list";
  uiState.milestones.forEach((milestone) => {
    const li = document.createElement("li");
    li.className = milestone.achieved ? "milestone achieved" : "milestone";
    li.textContent = milestone.label;
    milestoneList.appendChild(li);
  });
  milestones.appendChild(milestoneList);

  const history = document.createElement("div");
  history.className = "history";
  const historyTitle = document.createElement("h3");
  historyTitle.textContent = "Recent games";
  history.appendChild(historyTitle);

  if (uiState.history.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No games logged yet.";
    history.appendChild(empty);
  } else {
    const historyList = document.createElement("div");
    historyList.className = "history-list";
    uiState.history.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "history-row";
      const left = document.createElement("span");
      left.textContent = `${entry.date} - ${entry.result}`;
      const right = document.createElement("span");
      right.textContent = `Score ${entry.score} | Moves ${entry.moves}`;
      row.append(left, right);
      historyList.appendChild(row);
    });
    history.appendChild(historyList);
  }

  const closeButton = document.createElement("button");
  closeButton.className = "btn ghost";
  closeButton.dataset.action = "toggle-panel";
  closeButton.dataset.panel = "none";
  closeButton.textContent = "Close";

  panel.append(statsGrid, milestones, history, closeButton);
  return panel;
}

function buildHelpPanel(uiState: UiState): HTMLElement {
  const panel = document.createElement("section");
  panel.className = "panel help-panel";
  panel.dataset.panel = "help";
  if (uiState.activePanel !== "help") {
    panel.classList.add("hidden");
  }

  const title = document.createElement("h3");
  title.textContent = "How to play";

  const list = document.createElement("ul");
  list.className = "help-list";
  const steps = [
    "Click the stock to draw a card to the waste. Click again when empty to recycle the waste.",
    "Drag a face-up card (or a valid descending stack) to another tableau column.",
    "Drag the waste card or a tableau top card to foundations (A to K in suit).",
    "Click a facedown top card in a tableau column to flip it.",
    "Use New Game to reshuffle or Stop Game to end the current run.",
  ];
  steps.forEach((text) => {
    const li = document.createElement("li");
    li.textContent = text;
    list.appendChild(li);
  });

  const scoring = document.createElement("div");
  scoring.className = "scoring";
  const scoringTitle = document.createElement("h3");
  scoringTitle.textContent = "Scoring";
  const scoringList = document.createElement("ul");
  scoringList.className = "help-list";
  const scoringRules = [
    "+10 for moving a card to a foundation",
    "+5 for moving a card or stack within the tableau",
    "+5 for flipping a facedown card",
    "+100 bonus for completing all foundations",
  ];
  scoringRules.forEach((text) => {
    const li = document.createElement("li");
    li.textContent = text;
    scoringList.appendChild(li);
  });
  scoring.append(scoringTitle, scoringList);

  const closeButton = document.createElement("button");
  closeButton.className = "btn ghost";
  closeButton.dataset.action = "toggle-panel";
  closeButton.dataset.panel = "none";
  closeButton.textContent = "Close";

  panel.append(title, list, scoring, closeButton);
  return panel;
}

function buildNamePrompt(): HTMLElement {
  const overlay = document.createElement("div");
  overlay.className = "overlay";

  const card = document.createElement("div");
  card.className = "overlay-card";
  const title = document.createElement("h2");
  title.textContent = "Welcome";
  const text = document.createElement("p");
  text.textContent = "Enter your name to track scores.";
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Your name";
  input.maxLength = 24;
  input.dataset.role = "player-input";
  input.className = "text-input";
  const button = document.createElement("button");
  button.className = "btn";
  button.dataset.action = "save-name";
  button.textContent = "Start";
  card.append(title, text, input, button);
  overlay.appendChild(card);
  return overlay;
}

function buildEndOverlay(uiState: UiState): HTMLElement {
  const overlay = document.createElement("div");
  overlay.className = "overlay";

  const card = document.createElement("div");
  card.className = "overlay-card";
  const title = document.createElement("h2");
  title.textContent = uiState.gameResult === "win" ? "You Win" : "Game Stopped";
  const text = document.createElement("p");
  text.textContent = `Score ${uiState.score} | Moves ${uiState.moves}`;
  const button = document.createElement("button");
  button.className = "btn";
  button.dataset.action = "new-game";
  button.textContent = "New Game";
  card.append(title, text, button);
  overlay.appendChild(card);
  return overlay;
}

export function renderGame(
  state: GameState,
  root: HTMLElement,
  selection: Selection | null,
  uiState: UiState,
): void {
  root.replaceChildren();

  root.appendChild(buildHud(uiState));

  const panels = document.createElement("section");
  panels.className = "panels";
  panels.append(buildStatsPanel(uiState), buildHelpPanel(uiState));
  root.appendChild(panels);

  const topRow = document.createElement("section");
  topRow.className = "top-row";

  const stockWasteGroup = document.createElement("div");
  stockWasteGroup.className = "pile-group";

  const stockPile = document.createElement("div");
  stockPile.className = "pile stock";
  stockPile.dataset.pile = "stock";
  renderPile(stockPile, "Stock", state.stock[state.stock.length - 1], true);

  const wastePile = document.createElement("div");
  wastePile.className = "pile waste";
  wastePile.dataset.pile = "waste";
  renderPile(
    wastePile,
    "Waste",
    state.waste[state.waste.length - 1],
    false,
    selection?.type === "waste",
  );

  stockWasteGroup.append(stockPile, wastePile);

  const foundationGroup = document.createElement("div");
  foundationGroup.className = "foundation-group";

  (Object.keys(suitSymbols) as Suit[]).forEach((suit) => {
    const foundationPile = document.createElement("div");
    foundationPile.className = "pile foundation";
    foundationPile.dataset.pile = "foundation";
    foundationPile.dataset.suit = suit;
    const foundation = state.foundations[suit];
    renderPile(
      foundationPile,
      suitSymbols[suit],
      foundation[foundation.length - 1],
    );
    foundationGroup.appendChild(foundationPile);
  });

  topRow.append(stockWasteGroup, foundationGroup);

  const tableauRow = document.createElement("section");
  tableauRow.className = "tableau-row";

  state.tableau.forEach((column, columnIndex) => {
    const columnEl = document.createElement("div");
    columnEl.className = "tableau-column";
    columnEl.dataset.pile = "tableau";
    columnEl.dataset.column = columnIndex.toString();

    column.forEach((card, cardIndex) => {
      const isSelected =
        selection?.type === "tableau" &&
        selection.column === columnIndex &&
        cardIndex >= selection.index;
      const cardEl = createCardElement(card, isSelected);
      cardEl.dataset.column = columnIndex.toString();
      cardEl.dataset.index = cardIndex.toString();
      cardEl.style.setProperty("--index", cardIndex.toString());
      columnEl.appendChild(cardEl);
    });

    tableauRow.appendChild(columnEl);
  });

  const board = document.createElement("section");
  board.className = "board";
  board.append(topRow, tableauRow);
  root.appendChild(board);

  if (!uiState.playerName) {
    root.appendChild(buildNamePrompt());
  } else if (!uiState.gameActive && uiState.gameResult) {
    root.appendChild(buildEndOverlay(uiState));
  }
}
