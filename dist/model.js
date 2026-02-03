const suits = ["hearts", "diamonds", "clubs", "spades"];
const ranks = [
    "A",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "J",
    "Q",
    "K",
];
export function createDeck() {
    const deck = [];
    let idCounter = 0;
    for (const suit of suits) {
        for (const rank of ranks) {
            deck.push({
                id: `card-${idCounter++}`,
                suit,
                rank,
                faceUp: false,
            });
        }
    }
    return deck;
}
export function shuffle(input) {
    const array = [...input];
    for (let i = array.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}
export function createInitialState() {
    const deck = shuffle(createDeck());
    const tableau = Array.from({ length: 7 }, () => []);
    let deckIndex = 0;
    for (let column = 0; column < tableau.length; column += 1) {
        for (let row = 0; row <= column; row += 1) {
            const card = deck[deckIndex++];
            card.faceUp = row === column;
            tableau[column].push(card);
        }
    }
    const stock = deck.slice(deckIndex);
    for (const card of stock) {
        card.faceUp = false;
    }
    const foundations = {
        hearts: [],
        diamonds: [],
        clubs: [],
        spades: [],
    };
    return {
        tableau,
        foundations,
        stock,
        waste: [],
        moves: [],
    };
}
