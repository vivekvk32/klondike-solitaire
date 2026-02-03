import type { Card, GameState, Rank, Suit } from "./model.js";

const suitColors: Record<Suit, "red" | "black"> = {
  hearts: "red",
  diamonds: "red",
  clubs: "black",
  spades: "black",
};

const rankValues: Record<Rank, number> = {
  A: 1,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 11,
  Q: 12,
  K: 13,
};

export function getRankValue(rank: Rank): number {
  return rankValues[rank];
}

export function getSuitColor(suit: Suit): "red" | "black" {
  return suitColors[suit];
}

export function canMoveToFoundation(_card: Card, _foundation: Card[]): boolean {
  if (_foundation.length === 0) {
    return _card.rank === "A";
  }

  const top = _foundation[_foundation.length - 1];
  return (
    _card.suit === top.suit &&
    getRankValue(_card.rank) === getRankValue(top.rank) + 1
  );
}

export function canMoveToTableau(_card: Card, _targetColumn: Card[]): boolean {
  if (_targetColumn.length === 0) {
    return _card.rank === "K";
  }

  const top = _targetColumn[_targetColumn.length - 1];
  if (!top.faceUp) {
    return false;
  }

  return (
    getSuitColor(_card.suit) !== getSuitColor(top.suit) &&
    getRankValue(_card.rank) === getRankValue(top.rank) - 1
  );
}

export function canDrawFromStock(_state: GameState): boolean {
  return _state.stock.length > 0 || _state.waste.length > 0;
}

export function isFoundationComplete(_foundation: Card[]): boolean {
  return _foundation.length === 13;
}

export function getFoundationForSuit(state: GameState, suit: Suit): Card[] {
  return state.foundations[suit];
}

export function isValidTableauStack(cards: Card[]): boolean {
  if (cards.length === 0) {
    return false;
  }

  for (let i = 0; i < cards.length; i += 1) {
    if (!cards[i].faceUp) {
      return false;
    }

    if (i < cards.length - 1) {
      const current = cards[i];
      const next = cards[i + 1];
      const oppositeColor =
        getSuitColor(current.suit) !== getSuitColor(next.suit);
      const descending =
        getRankValue(current.rank) === getRankValue(next.rank) + 1;

      if (!oppositeColor || !descending) {
        return false;
      }
    }
  }

  return true;
}
