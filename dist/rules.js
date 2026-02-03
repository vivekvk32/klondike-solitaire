const suitColors = {
    hearts: "red",
    diamonds: "red",
    clubs: "black",
    spades: "black",
};
const rankValues = {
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
export function getRankValue(rank) {
    return rankValues[rank];
}
export function getSuitColor(suit) {
    return suitColors[suit];
}
export function canMoveToFoundation(_card, _foundation) {
    if (_foundation.length === 0) {
        return _card.rank === "A";
    }
    const top = _foundation[_foundation.length - 1];
    return (_card.suit === top.suit &&
        getRankValue(_card.rank) === getRankValue(top.rank) + 1);
}
export function canMoveToTableau(_card, _targetColumn) {
    if (_targetColumn.length === 0) {
        return _card.rank === "K";
    }
    const top = _targetColumn[_targetColumn.length - 1];
    if (!top.faceUp) {
        return false;
    }
    return (getSuitColor(_card.suit) !== getSuitColor(top.suit) &&
        getRankValue(_card.rank) === getRankValue(top.rank) - 1);
}
export function canDrawFromStock(_state) {
    return _state.stock.length > 0 || _state.waste.length > 0;
}
export function isFoundationComplete(_foundation) {
    return _foundation.length === 13;
}
export function getFoundationForSuit(state, suit) {
    return state.foundations[suit];
}
export function isValidTableauStack(cards) {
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
            const oppositeColor = getSuitColor(current.suit) !== getSuitColor(next.suit);
            const descending = getRankValue(current.rank) === getRankValue(next.rank) + 1;
            if (!oppositeColor || !descending) {
                return false;
            }
        }
    }
    return true;
}
