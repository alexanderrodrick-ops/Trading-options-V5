# Probability Terminal

Probability Terminal is a static stock-analysis dashboard built with plain HTML, CSS, and JavaScript so it can be deployed directly to GitHub Pages.

It replaces the broken pasted React snippet with a working site that includes:

- Live daily market data from Twelve Data
- Stock search by company name or ticker
- Manual price-entry mode for custom testing
- Adjustable chart windows so you can review 1 month, 3 month, 6 month, or 1 year candle ranges
- A TradingView-inspired terminal UI
- Candlestick chart rendering with MA20 and MA50 overlays
- Support and resistance detection
- Breakout and breakdown detection
- A bullish probability score instead of simple BUY or SELL labels
- A strategy playbook comparing different capital deployment ideas
- A dedicated `strategy.html` page for trade projections, option sizing, Greeks, and overall judgment
- A Greeks panel with Delta, Gamma, Theta, Vega, and Rho
- A Black-Scholes math panel for European call pricing
- A 1-year backtest with equity curve, win rate, drawdown, and trade log
- Local browser storage for your last symbol and API key
- Built-in explanation panels so the site is easier to understand on first use

## Files

- `index.html` - dashboard structure
- `styles.css` - trading terminal layout and visual design
- `app.js` - API fetching, analytics engine, candlestick rendering, and backtesting
- `strategy.html` - dedicated options and strategy workflow page
- `strategy.js` - projection logic, Greeks explanations, and Black-Scholes summary

## Run locally

Open `index.html` in a browser, or use a simple static server if you prefer.

## GitHub Pages deploy

1. Create a new GitHub repository.
2. Upload `index.html`, `styles.css`, `app.js`, and `.gitignore`.
3. Commit and push to `main`.
4. In GitHub, open `Settings -> Pages`.
5. Set the source to deploy from the `main` branch root.

## API setup

This site uses the Twelve Data API.

- Create an account at [Twelve Data](https://twelvedata.com/).
- Copy your API key from the Twelve Data dashboard.
- Paste the key into the API key field in the app.

Because this is a fully static site, the API key is entered in the browser and stored in local storage on that device.

## Notes

- If the API request fails or your key is missing, the app now shows a clear error instead of pretending to load real prices.
- The backtest is a simple rules-based simulation, not financial advice.
- The chart is custom SVG-based, which keeps the site dependency-free and GitHub Pages friendly.
