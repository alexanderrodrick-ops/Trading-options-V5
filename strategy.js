const SNAPSHOT_KEY = "probability-terminal-snapshot";

const ui = {
  strategySymbol: document.querySelector("#strategy-symbol"),
  summarySymbol: document.querySelector("#summary-symbol"),
  summaryProbability: document.querySelector("#summary-probability"),
  summaryBreakout: document.querySelector("#summary-breakout"),
  summaryVolatility: document.querySelector("#summary-volatility"),
  overallJudgment: document.querySelector("#overall-judgment"),
  judgmentList: document.querySelector("#judgment-list"),
  projectionResults: document.querySelector("#projection-results"),
  greekExplainerGrid: document.querySelector("#greek-explainer-grid"),
  blackScholesGrid: document.querySelector("#black-scholes-grid"),
  capitalInput: document.querySelector("#capital-input"),
  upsideInput: document.querySelector("#upside-input"),
  downsideInput: document.querySelector("#downside-input"),
  projectionButton: document.querySelector("#projection-button"),
};

const snapshot = loadSnapshot();

ui.projectionButton.addEventListener("click", renderProjection);

renderPage();

function loadSnapshot() {
  try {
    return JSON.parse(localStorage.getItem(SNAPSHOT_KEY));
  } catch (error) {
    console.warn("Unable to load strategy snapshot.", error);
    return null;
  }
}

function renderPage() {
  if (!snapshot) {
    ui.strategySymbol.textContent = "No saved analysis";
    ui.overallJudgment.textContent =
      "Run the main dashboard first so this page has a current trade snapshot to work from.";
    return;
  }

  ui.strategySymbol.textContent = `${snapshot.symbol} strategy ready`;
  ui.summarySymbol.textContent = snapshot.symbol;
  ui.summaryProbability.textContent = `${snapshot.probability}%`;
  ui.summaryBreakout.textContent = snapshot.breakout;
  ui.summaryVolatility.textContent = `${(snapshot.annualVolatility * 100).toFixed(2)}%`;
  ui.overallJudgment.textContent = snapshot.overallJudgment;

  renderJudgmentList();
  renderProjection();
  renderGreeks();
  renderBlackScholes();
}

function renderJudgmentList() {
  const items = [
    {
      title: "Directional read",
      body: snapshot.bias.detail,
    },
    {
      title: "Support and resistance",
      body: `Support is near ${formatCurrency(snapshot.support)} and resistance is near ${formatCurrency(snapshot.resistance)}.`,
    },
    {
      title: "Backtest context",
      body: `The current rules-based strategy returned ${formatPercent(snapshot.backtest.strategyReturn)} versus ${formatPercent(snapshot.backtest.buyHoldReturn)} for buy and hold.`,
    },
  ];

  ui.judgmentList.innerHTML = items
    .map(
      (item) => `
        <article class="judgment-item">
          <strong>${item.title}</strong>
          <p>${item.body}</p>
        </article>
      `
    )
    .join("");
}

function renderProjection() {
  if (!snapshot) {
    return;
  }

  const capital = Math.max(100, Number(ui.capitalInput.value) || 1000);
  const upsideMove = (Number(ui.upsideInput.value) || 8) / 100;
  const downsideMove = (Number(ui.downsideInput.value) || -5) / 100;
  const contractCost = snapshot.options.callPrice * 100;
  const contracts = Math.max(1, Math.floor(capital / contractCost));
  const premiumUsed = contracts * contractCost;
  const estimatedUpsideOption = estimateCallValue(snapshot, snapshot.currentClose * (1 + upsideMove));
  const estimatedDownsideOption = estimateCallValue(snapshot, snapshot.currentClose * (1 + downsideMove));
  const upsidePnl = contracts * 100 * (estimatedUpsideOption - snapshot.options.callPrice);
  const downsidePnl = contracts * 100 * (estimatedDownsideOption - snapshot.options.callPrice);

  ui.projectionResults.innerHTML = `
    <article class="projection-card">
      <strong>Contracts you could buy</strong>
      <p>${contracts} contract(s), using about ${formatCurrency(premiumUsed)} of premium.</p>
    </article>
    <article class="projection-card">
      <strong>Upside scenario</strong>
      <p>If the stock moves ${formatPercent(upsideMove * 100)} by expiry, the model estimates the call value near ${formatCurrency(estimatedUpsideOption)} and a rough P/L near ${formatCurrency(upsidePnl)}.</p>
    </article>
    <article class="projection-card">
      <strong>Downside scenario</strong>
      <p>If the stock moves ${formatPercent(downsideMove * 100)} by expiry, the model estimates the call value near ${formatCurrency(estimatedDownsideOption)} and a rough P/L near ${formatCurrency(downsidePnl)}.</p>
    </article>
    <article class="projection-card">
      <strong>Plain-English trading note</strong>
      <p>To actually place this in options trading, you would choose the same strike and expiry shown below, review the premium per contract, and size the number of contracts so the total premium fits your capital and risk tolerance.</p>
    </article>
  `;
}

function renderGreeks() {
  const items = [
    {
      title: `Delta: ${snapshot.options.delta.toFixed(3)}`,
      body: "Delta measures how much the option price should change for about a $1 move in the stock. Higher delta means the option acts more like stock.",
    },
    {
      title: `Gamma: ${snapshot.options.gamma.toFixed(4)}`,
      body: "Gamma measures how quickly delta changes. High gamma means the option becomes more sensitive as the stock moves.",
    },
    {
      title: `Theta: ${snapshot.options.theta.toFixed(3)} per day`,
      body: "Theta is time decay. It estimates how much value the option can lose each day just from time passing.",
    },
    {
      title: `Vega: ${snapshot.options.vega.toFixed(3)}`,
      body: "Vega measures how much the option price reacts to changes in implied volatility. Higher vega means volatility matters more.",
    },
    {
      title: `Rho: ${snapshot.options.rho.toFixed(3)}`,
      body: "Rho measures how much the option changes as interest rates move. It usually matters less than delta, theta, or vega for shorter trades.",
    },
    {
      title: "Why they matter together",
      body: "A trade is rarely about just one Greek. Delta drives direction, gamma changes responsiveness, theta punishes waiting, and vega can either help or hurt if volatility shifts.",
    },
  ];

  ui.greekExplainerGrid.innerHTML = items
    .map(
      (item) => `
        <article class="greek-card">
          <strong>${item.title}</strong>
          <p>${item.body}</p>
        </article>
      `
    )
    .join("");
}

function renderBlackScholes() {
  ui.blackScholesGrid.innerHTML = `
    <article class="math-card">
      <strong>Stock price (S)</strong>
      <p>${formatCurrency(snapshot.currentClose)}</p>
    </article>
    <article class="math-card">
      <strong>Strike (K)</strong>
      <p>${formatCurrency(snapshot.options.strike)}</p>
    </article>
    <article class="math-card">
      <strong>Time to expiry (t)</strong>
      <p>${snapshot.options.daysToExpiry} days, or ${snapshot.options.time.toFixed(3)} years.</p>
    </article>
    <article class="math-card">
      <strong>Risk-free rate (r)</strong>
      <p>${(snapshot.options.rate * 100).toFixed(2)}%</p>
    </article>
    <article class="math-card">
      <strong>Volatility (sigma)</strong>
      <p>${(snapshot.options.volatility * 100).toFixed(2)}%</p>
    </article>
    <article class="math-card">
      <strong>d1 and d2</strong>
      <p>d1 = ${snapshot.options.d1.toFixed(3)}, d2 = ${snapshot.options.d2.toFixed(3)}</p>
    </article>
    <article class="math-card">
      <strong>Model judgment</strong>
      <p>The model prices the call near ${formatCurrency(snapshot.options.callPrice)}. That suggests the premium is the starting cost of the trade before commissions or slippage.</p>
    </article>
    <article class="math-card">
      <strong>How to use it</strong>
      <p>If the premium feels too expensive for the current probability and volatility, a spread or smaller position is usually cleaner than forcing a full-sized long call.</p>
    </article>
  `;
}

function estimateCallValue(snapshotData, futureSpot) {
  const time = snapshotData.options.time;
  const rate = snapshotData.options.rate;
  const volatility = snapshotData.options.volatility;
  const strike = snapshotData.options.strike;
  const sqrtTime = Math.sqrt(time);
  const d1 =
    (Math.log(futureSpot / strike) + (rate + (volatility ** 2) / 2) * time) /
    (volatility * sqrtTime);
  const d2 = d1 - volatility * sqrtTime;

  return normalCdf(d1) * futureSpot - normalCdf(d2) * strike * Math.exp(-rate * time);
}

function normalCdf(value) {
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value) / Math.sqrt(2);
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf =
    1 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-(x ** 2)));

  return 0.5 * (1 + sign * erf);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}
