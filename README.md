# Klondike Solitaire (Milestone 1)

## Run locally
1. Install dependencies:

```bash
npm install
```

2. Build TypeScript:

```bash
npm run build
```

3. Serve the folder (any static server works). For example:

```bash
npx serve .
```

Or use Python:

```bash
python -m http.server 8000
```

Then open the local URL shown in the terminal.

## Structure
- `src/model.ts` state types + shuffle/deal
- `src/rules.ts` move rules
- `src/ui.ts` DOM rendering
- `src/main.ts` app bootstrap

## Controls
- Click stock to draw to waste. When stock is empty, click to recycle waste.
- Click a face-up tableau card to select a stack; click a target column or card to move.
- Click waste to select its top card; click a target column or foundation to move.
- Click a facedown top card in a tableau column to flip it.
- Drag a face-up card or valid stack to move it between tableau columns.
- Drag the waste card to a tableau column or foundation.
- Use `New Game` to reshuffle and `Stop Game` to end the current game.

## Next steps (Milestone 2)
- Add double-click auto-move to foundation.
- Add undo and move history viewer.
- Add sound and win animation.
