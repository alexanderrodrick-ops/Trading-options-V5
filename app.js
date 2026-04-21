const STORAGE_KEY = "probability-terminal-settings";
const SNAPSHOT_KEY = "probability-terminal-snapshot";
const DEFAULT_EQUITY = 10000;
const chartRoot = document.querySelector("#candlestick-chart");
const equityRoot = document.querySelector("#equity-chart");
const form = document.querySelector("#controls-form");
const searchInput = document.querySelector("#search-input");
const symbolInput = document.querySelector("#symbol-input");
const apiKeyInput = document.querySelector("#api-key-input");
const windowInput = document.querySelector("#window-input");
const searchButton = document.querySelector("#search-button");
const manualValuesInput = document.querySelector("#manual-values");
const manualAnalyzeButton = document.querySelector("#manual-analyze-button");
const strikeInput = document.querySelector("#strike-input");
const daysInput = document.querySelector("#days-input");
const rateInput = document.querySelector("#rate-input");
const volInput = document.querySelector("#vol-input");
const messageBanner = document.querySelector("#message-banner");
const connectionLabel = document.querySelector("#connection-label");
const patternList = document.querySelector("#pattern-list");
const factorGrid = document.querySelector("#factor-grid");
const tradeLogBody = document.querySelector("#trade-log-body");
const searchResults = document.querySelector("#search-results");
const strategyGrid = document.querySelector("#strategy-grid");
const mathGrid = document.querySelector("#math-grid");
const presetButtons = Array.from(document.querySelectorAll(".preset-button"));
const rangeButtons = Array.from(document.querySelectorAll(".range-button"));

const ui = {
  probabilityScore: document.querySelector("#probability-score"),
  signalBias: document.querySelector("#signal-bias"),
  signalExplainer: document.querySelector("#signal-explainer"),
  lastClose: document.querySelector("#last-close"),
  dailyChange: document.querySelector("#daily-change"),
  rsiValue: document.querySelector("#rsi-value"),
  trendValue: document.querySelector("#trend-value"),
  chartTitle: document.querySelector("#chart-title"),
  strategyReturn: document.querySelector("#strategy-return"),
  buyholdReturn: document.querySelector("#buyhold-return"),
  winRate: document.querySelector("#win-rate"),
  maxDrawdown: document.querySelector("#max-drawdown"),
  endingEquity: document.querySelector("#ending-equity"),
  gaugeFill: document.querySelector("#gauge-fill"),
  optionPrice: document.querySelector("#option-price"),
  deltaValue: document.querySelector("#delta-value"),
  gammaValue: document.querySelector("#gamma-value"),
  thetaValue: document.querySelector("#theta-value"),
  vegaValue: document.querySelector("#vega-value"),
  rhoValue: document.querySelector("#rho-value"),
};

const state = {
  settings: loadSettings(),
  candles: [],
  analytics: null,
  symbol: "MSFT",
  loading: false,
  mode: "live",
  chartRange: 90,
};

hydrateForm();
bindEvents();
loadSymbol(state.settings.symbol || "MSFT");

function bindEvents() {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    loadSymbol(symbolInput.value.trim().toUpperCase() || "MSFT");
  });

  searchButton.addEventListener("click", () => {
    runSymbolSearch(searchInput.value.trim());
  });

  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      runSymbolSearch(searchInput.value.trim());
    }
  });

  manualAnalyzeButton.addEventListener("click", () => {
    analyzeManualValues();
  });

  [strikeInput, daysInput, rateInput, volInput].forEach((input) => {
    input.addEventListener("input", () => {
      if (state.analytics) {
        state.analytics = buildAnalytics(state.candles);
        renderDashboard();
      }
    });
  });

  presetButtons.forEach((button) => {
    button.addEventListener("click", () => {
      symbolInput.value = button.dataset.symbol;
      loadSymbol(button.dataset.symbol);
    });
  });

  rangeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.chartRange = Number(button.dataset.range);
      rangeButtons.forEach((item) => {
        item.classList.toggle("is-active", item === button);
      });
      if (state.analytics) {
        renderDashboard();
      }
    });
  });
}

function hydrateForm() {
  symbolInput.value = state.settings.symbol || "MSFT";
  apiKeyInput.value = state.settings.apiKey || "";
  windowInput.value = state.settings.window || "252";
  manualValuesInput.value = state.settings.manualValues || "";
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
      symbol: "MSFT",
      apiKey: "",
      window: "252",
      manualValues: "",
    };
  } catch (error) {
    console.warn("Unable to load saved settings.", error);
    return {
      symbol: "MSFT",
      apiKey: "",
      window: "252",
      manualValues: "",
    };
  }
}

function saveSettings() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      symbol: symbolInput.value.trim().toUpperCase(),
      apiKey: apiKeyInput.value.trim(),
      window: windowInput.value,
      manualValues: manualValuesInput.value.trim(),
    })
  );
}

async function loadSymbol(symbol) {
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    connectionLabel.textContent = "API key required";
    setMessage("Enter your Twelve Data API key to load live stock data.", true);
    return;
  }

  setLoading(true, `Fetching ${symbol} daily candles...`);
  saveSettings();

  try {
    const candles = await fetchDailySeries({
      symbol,
      apiKey,
      days: Number(windowInput.value),
    });

    if (candles.length < 60) {
      throw new Error("Not enough market history returned for analysis.");
    }

    state.symbol = symbol;
    state.candles = candles;
    state.analytics = buildAnalytics(candles);
    state.mode = "live";
    renderDashboard();
    connectionLabel.textContent = `Live data loaded for ${symbol}`;
    setMessage(`Loaded ${candles.length} daily candles for ${symbol}.`);
  } catch (error) {
    console.error(error);
    connectionLabel.textContent = "Live data unavailable";
    setMessage(error.message || "Unable to load live market data right now.", true);
  } finally {
    setLoading(false);
  }
}

async function runSymbolSearch(query) {
  const apiKey = apiKeyInput.value.trim();

  if (!query) {
    searchResults.innerHTML = "";
    setMessage("Enter a company name or ticker to search for live stock matches.");
    return;
  }

  if (!apiKey) {
    setMessage("Enter your Twelve Data API key before searching for stocks.", true);
    return;
  }

  setLoading(true, `Searching for matches for ${query}...`);

  try {
    const matches = await fetchSymbolMatches({
      keywords: query,
      apiKey,
    });
    renderSearchResults(matches);
    setMessage(
      matches.length
        ? `Found ${matches.length} matching stocks for "${query}".`
        : `No stock matches found for "${query}".`
    );
  } catch (error) {
    console.error(error);
    setMessage(error.message || "Unable to search symbols right now.", true);
    renderSearchResults([]);
  } finally {
    setLoading(false);
  }
}

async function fetchSymbolMatches({ keywords, apiKey }) {
  const url = new URL("https://api.twelvedata.com/symbol_search");
  url.searchParams.set("symbol", keywords);
  url.searchParams.set("apikey", apiKey);

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(`Symbol search failed with status ${response.status}.`);
  }

  const payload = await response.json();
  const matches = payload.data;

  if (!matches) {
    const message = payload.message || payload.status;
    throw new Error(message || "Search results were not returned by the market API.");
  }

  return matches.slice(0, 6).map((match) => ({
    symbol: match.symbol,
    name: match.instrument_name || match.symbol,
    region: match.country || match.exchange || "Unknown market",
    type: match.instrument_type || "Instrument",
    currency: match.currency || "USD",
  }));
}

function analyzeManualValues() {
  const values = parseManualValues(manualValuesInput.value);

  if (values.length < 20) {
    setMessage("Manual mode needs at least 20 price values, and 60 or more works better.", true);
    return;
  }

  saveSettings();

  const candles = createCandlesFromCloses(values);
  state.symbol = "MANUAL";
  state.candles = candles;
  state.analytics = buildAnalytics(candles);
  state.mode = "manual";
  renderDashboard();
  connectionLabel.textContent = "Manual data loaded";
  setMessage(`Analyzed ${values.length} manual price points.`);
}

async function fetchDailySeries({ symbol, apiKey, days }) {
  const url = new URL("https://api.twelvedata.com/time_series");
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("interval", "1day");
  url.searchParams.set("outputsize", String(days));
  url.searchParams.set("order", "asc");
  url.searchParams.set("apikey", apiKey);

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(`Market API request failed with status ${response.status}.`);
  }

  const payload = await response.json();
  const series = payload.values;

  if (!series) {
    const message = payload.message || payload.status || payload.code;
    throw new Error(message || "Market API did not return daily series data.");
  }

  return series
    .map((values) => ({
      date: values.datetime,
      open: Number(values.open),
      high: Number(values.high),
      low: Number(values.low),
      close: Number(values.close),
      volume: Number(values.volume || 0),
    }))
    .filter((candle) => Number.isFinite(candle.close))
    .slice(-days);
}

function parseManualValues(rawInput) {
  return rawInput
    .split(/[\s,]+/)
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0);
}

function createCandlesFromCloses(closes) {
  const candles = [];
  let date = new Date();
  date.setDate(date.getDate() - closes.length * 1.6);

  closes.forEach((close, index) => {
    do {
      date.setDate(date.getDate() + 1);
    } while (date.getDay() === 0 || date.getDay() === 6);

    const previousClose = closes[index - 1] ?? close;
    const open = previousClose;
    const swing = Math.max(close, open) * 0.012;

    candles.push({
      date: date.toISOString().slice(0, 10),
      open,
      high: Math.max(open, close) + swing,
      low: Math.min(open, close) - swing,
      close,
      volume: 1000000,
    });
  });

  return candles;
}

function buildAnalytics(candles) {
  const closes = candles.map((candle) => candle.close);
  const volumes = candles.map((candle) => candle.volume);
  const ma20Series = movingAverageSeries(closes, 20);
  const ma50Series = movingAverageSeries(closes, 50);
  const currentClose = closes.at(-1);
  const previousClose = closes.at(-2) || currentClose;
  const dailyChange = ((currentClose - previousClose) / previousClose) * 100;
  const trendPercent = ((currentClose - closes[0]) / closes[0]) * 100;
  const rsiValue = calculateRSI(closes, 14);
  const momentum = percentageMove(closes.at(-6) || closes[0], currentClose);
  const support = detectSupport(candles.slice(-80));
  const resistance = detectResistance(candles.slice(-80));
  const breakout = detectBreakout(currentClose, support, resistance);
  const volumeRatio = currentVolumeRatio(volumes);
  const annualVolatility = calculateHistoricalVolatility(closes);
  const factorScores = scoreFactors({
    close: currentClose,
    ma20: ma20Series.at(-1),
    ma50: ma50Series.at(-1),
    rsiValue,
    trendPercent,
    momentum,
    breakout,
    volumeRatio,
    support,
    resistance,
  });
  const probability = clamp(
    Math.round(
      50 +
        factorScores.reduce((total, factor) => total + factor.score * factor.weight, 0) *
          7.5
    ),
    1,
    99
  );
  const bias = describeProbability(probability, breakout);
  const backtest = runBacktest(candles);
  const options = calculateOptionAnalytics({
    spot: currentClose,
    annualVolatility,
  });
  const strategies = buildStrategies({
    probability,
    breakout,
    annualVolatility,
    options,
    trendPercent,
  });
  const overallJudgment = buildOverallJudgment({
    probability,
    breakout,
    trendPercent,
    options,
  });

  return {
    currentClose,
    dailyChange,
    trendPercent,
    rsiValue,
    ma20Series,
    ma50Series,
    support,
    resistance,
    breakout,
    factorScores,
    probability,
    bias,
    backtest,
    annualVolatility,
    options,
    strategies,
    overallJudgment,
  };
}

function movingAverageSeries(values, period) {
  return values.map((_, index) => {
    if (index + 1 < period) {
      return null;
    }

    const slice = values.slice(index + 1 - period, index + 1);
    return slice.reduce((sum, value) => sum + value, 0) / period;
  });
}

function calculateRSI(prices, period = 14) {
  if (prices.length < period + 1) {
    return null;
  }

  let gain = 0;
  let loss = 0;

  for (let index = 1; index <= period; index += 1) {
    const diff = prices[index] - prices[index - 1];
    if (diff >= 0) {
      gain += diff;
    } else {
      loss += Math.abs(diff);
    }
  }

  let averageGain = gain / period;
  let averageLoss = loss / period;

  for (let index = period + 1; index < prices.length; index += 1) {
    const diff = prices[index] - prices[index - 1];
    const currentGain = diff > 0 ? diff : 0;
    const currentLoss = diff < 0 ? Math.abs(diff) : 0;

    averageGain = (averageGain * (period - 1) + currentGain) / period;
    averageLoss = (averageLoss * (period - 1) + currentLoss) / period;
  }

  const relativeStrength = averageGain / (averageLoss || 1);
  return 100 - 100 / (1 + relativeStrength);
}

function detectSupport(candles) {
  const lows = candles.map((candle) => candle.low);
  const lowest = Math.min(...lows);
  const cluster = lows.filter((value) => value <= lowest * 1.02);
  return average(cluster);
}

function detectResistance(candles) {
  const highs = candles.map((candle) => candle.high);
  const highest = Math.max(...highs);
  const cluster = highs.filter((value) => value >= highest * 0.98);
  return average(cluster);
}

function detectBreakout(close, support, resistance) {
  if (close > resistance * 1.005) {
    return "Bullish breakout";
  }

  if (close < support * 0.995) {
    return "Bearish breakdown";
  }

  if (close > resistance * 0.985) {
    return "Testing resistance";
  }

  if (close < support * 1.015) {
    return "Testing support";
  }

  return "Range-bound";
}

function currentVolumeRatio(volumes) {
  const latest = volumes.at(-1);
  const recent = average(volumes.slice(-20));
  return latest / (recent || 1);
}

function calculateHistoricalVolatility(closes) {
  if (closes.length < 21) {
    return 0.25;
  }

  const logReturns = closes
    .slice(1)
    .map((close, index) => Math.log(close / closes[index]))
    .filter((value) => Number.isFinite(value));
  const avgReturn = average(logReturns);
  const variance =
    average(logReturns.map((value) => (value - avgReturn) ** 2));

  return Math.max(0.01, Math.sqrt(variance) * Math.sqrt(252));
}

function scoreFactors({ close, ma20, ma50, rsiValue, trendPercent, momentum, breakout, volumeRatio, support, resistance }) {
  const distanceToResistance = percentageMove(close, resistance);
  const distanceFromSupport = percentageMove(support, close);

  return [
    {
      label: "Trend alignment",
      note: ma20 > ma50 ? "Fast average leading slow average" : "Long trend still weak",
      score: ma20 > ma50 ? 1.2 : -1.1,
      weight: 1.6,
    },
    {
      label: "RSI posture",
      note:
        rsiValue < 35
          ? "Oversold zone may support a rebound"
          : rsiValue > 70
            ? "Overbought zone is capping upside"
            : "Momentum sits in a balanced range",
      score: rsiValue < 35 ? 0.9 : rsiValue > 70 ? -1 : 0.25,
      weight: 1.2,
    },
    {
      label: "12-day momentum",
      note: momentum >= 0 ? "Recent close is pressing upward" : "Recent close is fading lower",
      score: momentum >= 0 ? clamp(momentum / 6, 0.2, 1.1) : clamp(momentum / 6, -1.1, -0.2),
      weight: 1.1,
    },
    {
      label: "Breakout state",
      note: breakout,
      score:
        breakout === "Bullish breakout"
          ? 1.3
          : breakout === "Bearish breakdown"
            ? -1.3
            : breakout === "Testing resistance"
              ? 0.45
              : breakout === "Testing support"
                ? -0.2
                : 0,
      weight: 1.4,
    },
    {
      label: "Volume confirmation",
      note:
        volumeRatio > 1.2
          ? "Volume is expanding behind the move"
          : "Volume is quiet, so conviction is lower",
      score: volumeRatio > 1.2 ? 0.75 : -0.15,
      weight: 0.8,
    },
    {
      label: "Market structure",
      note:
        distanceFromSupport < 3
          ? "Price is sitting close to support"
          : distanceToResistance < 3
            ? "Price is pressing into resistance"
            : "Price is between major levels",
      score: distanceFromSupport < 3 ? 0.65 : distanceToResistance < 3 ? -0.55 : 0.15,
      weight: 1,
    },
    {
      label: "1-year trend",
      note: trendPercent >= 0 ? "The broader trend remains positive" : "The broader trend remains negative",
      score: trendPercent >= 0 ? clamp(trendPercent / 18, 0.2, 1.1) : clamp(trendPercent / 18, -1.1, -0.2),
      weight: 1.3,
    },
  ];
}

function describeProbability(probability, breakout) {
  if (probability >= 75) {
    return {
      title: "Bullish momentum stack",
      detail: `${breakout}. The weighted model sees a strong continuation setup.`,
    };
  }

  if (probability >= 60) {
    return {
      title: "Constructive bullish setup",
      detail: `${breakout}. Conditions lean positive, but confirmation still matters.`,
    };
  }

  if (probability <= 25) {
    return {
      title: "High-risk downside setup",
      detail: `${breakout}. Multiple factors point toward weakness.`,
    };
  }

  if (probability <= 40) {
    return {
      title: "Defensive posture",
      detail: `${breakout}. Risk is tilted lower until strength improves.`,
    };
  }

  return {
    title: "Neutral setup",
    detail: `${breakout}. The model is waiting for a clearer directional edge.`,
  };
}

function calculateOptionAnalytics({ spot, annualVolatility }) {
  const strike = Number(strikeInput.value) || roundTo(spot, 5);
  const daysToExpiry = Math.max(1, Number(daysInput.value) || 45);
  const rate = (Number(rateInput.value) || 4.5) / 100;
  const volatility = Math.max(0.01, (Number(volInput.value) || annualVolatility * 100) / 100);
  const time = daysToExpiry / 365;
  const sqrtTime = Math.sqrt(time);
  const d1 =
    (Math.log(spot / strike) + (rate + (volatility ** 2) / 2) * time) /
    (volatility * sqrtTime);
  const d2 = d1 - volatility * sqrtTime;
  const nd1 = normalCdf(d1);
  const nd2 = normalCdf(d2);
  const pdfD1 = normalPdf(d1);
  const callPrice = nd1 * spot - nd2 * strike * Math.exp(-rate * time);
  const delta = nd1;
  const gamma = pdfD1 / (spot * volatility * sqrtTime);
  const theta =
    (-(spot * pdfD1 * volatility) / (2 * sqrtTime) -
      rate * strike * Math.exp(-rate * time) * nd2) /
    365;
  const vega = (spot * pdfD1 * sqrtTime) / 100;
  const rho = (strike * time * Math.exp(-rate * time) * nd2) / 100;

  return {
    strike,
    daysToExpiry,
    rate,
    volatility,
    time,
    d1,
    d2,
    nd1,
    nd2,
    callPrice,
    delta,
    gamma,
    theta,
    vega,
    rho,
  };
}

function buildStrategies({ probability, breakout, annualVolatility, options, trendPercent }) {
  const volPct = annualVolatility * 100;
  const premiumPct = (options.callPrice / options.strike) * 100;

  return [
    {
      label: "Core share accumulation",
      badge: probability >= 60 ? "Best fit" : "Lower conviction",
      summary:
        probability >= 60
          ? "Use stock when the trend and probability score are aligned."
          : "Use smaller share size while the signal stays mixed.",
      body: `A plain equity position avoids option time decay. This works best when the broader trend is ${trendPercent >= 0 ? "rising" : "soft"} and you want cleaner directional exposure.`,
    },
    {
      label: "Long call",
      badge: premiumPct < 8 ? "Convex upside" : "Expensive premium",
      summary:
        premiumPct < 8
          ? "Leverages upside if you expect a sharp move."
          : "Premium is relatively rich, so you need a stronger move to win.",
      body: `Delta at ${options.delta.toFixed(2)} means the call currently behaves like about ${(options.delta * 100).toFixed(0)} shares per contract. Theta at ${options.theta.toFixed(3)} per day reminds you that waiting has a cost.`,
    },
    {
      label: "Bull call spread",
      badge: volPct > 30 ? "Capital efficient" : "Moderate premium control",
      summary:
        volPct > 30
          ? "Useful when volatility is elevated and outright calls are expensive."
          : "Caps upside, but reduces premium outlay versus a naked long call.",
      body: `A debit spread suits ${breakout.toLowerCase()} conditions when you want upside participation with a defined cost. It is often a cleaner choice than buying a full call in a high-volatility tape.`,
    },
  ];
}

function buildOverallJudgment({ probability, breakout, trendPercent, options }) {
  if (probability >= 70) {
    return `Bullish bias. The setup supports either stock accumulation or a defined-risk bullish options structure. ${breakout} and Delta at ${options.delta.toFixed(2)} suggest the call is responsive to upside movement.`;
  }

  if (probability >= 55) {
    return `Cautiously bullish. Consider scaling in slowly or using a spread instead of paying full option premium. The trend is ${trendPercent >= 0 ? "still positive" : "mixed"}, so risk control matters.`;
  }

  if (probability <= 40) {
    return `Defensive posture. This is not a strong long setup right now. Waiting, hedging, or reducing size is more sensible than chasing upside premium.`;
  }

  return `Neutral setup. The data does not support an aggressive trade. Wait for a cleaner breakout, stronger trend confirmation, or a cheaper options structure.`;
}

function runBacktest(candles) {
  const closes = candles.map((candle) => candle.close);
  let cash = DEFAULT_EQUITY;
  let shares = 0;
  let entryPrice = null;
  let entryDate = null;
  let peakEquity = DEFAULT_EQUITY;
  let maxDrawdown = 0;
  const trades = [];
  const equityCurve = [];

  for (let index = 60; index < candles.length; index += 1) {
    const slice = candles.slice(0, index + 1);
    const analytics = buildBacktestProbability(slice);
    const price = closes[index];
    const probability = analytics.probability;

    if (probability >= 60 && shares === 0) {
      shares = cash / price;
      cash = 0;
      entryPrice = price;
      entryDate = candles[index].date;
    } else if (probability < 45 && shares > 0) {
      const proceeds = shares * price;
      const tradeReturn = ((price - entryPrice) / entryPrice) * 100;
      trades.push({
        entryDate,
        exitDate: candles[index].date,
        entryPrice,
        exitPrice: price,
        returnPct: tradeReturn,
      });
      cash = proceeds;
      shares = 0;
      entryPrice = null;
      entryDate = null;
    }

    const totalEquity = cash + shares * price;
    peakEquity = Math.max(peakEquity, totalEquity);
    maxDrawdown = Math.min(maxDrawdown, ((totalEquity - peakEquity) / peakEquity) * 100);
    equityCurve.push({
      date: candles[index].date,
      equity: totalEquity,
    });
  }

  const lastClose = closes.at(-1);

  if (shares > 0) {
    const finalEquity = shares * lastClose;
    trades.push({
      entryDate,
      exitDate: candles.at(-1).date,
      entryPrice,
      exitPrice: lastClose,
      returnPct: ((lastClose - entryPrice) / entryPrice) * 100,
    });
    cash = finalEquity;
  }

  const wins = trades.filter((trade) => trade.returnPct > 0).length;
  const buyHoldReturn = ((lastClose - closes[0]) / closes[0]) * 100;
  const strategyReturn = ((cash - DEFAULT_EQUITY) / DEFAULT_EQUITY) * 100;

  return {
    trades,
    equityCurve,
    strategyReturn,
    buyHoldReturn,
    winRate: trades.length ? (wins / trades.length) * 100 : 0,
    maxDrawdown,
    endingEquity: cash,
  };
}

function buildBacktestProbability(candles) {
  const closes = candles.map((candle) => candle.close);
  const volumes = candles.map((candle) => candle.volume);
  const ma20 = movingAverageSeries(closes, 20).at(-1);
  const ma50 = movingAverageSeries(closes, 50).at(-1);
  const currentClose = closes.at(-1);
  const support = detectSupport(candles.slice(-80));
  const resistance = detectResistance(candles.slice(-80));
  const factors = scoreFactors({
    close: currentClose,
    ma20,
    ma50,
    rsiValue: calculateRSI(closes),
    trendPercent: percentageMove(closes[0], currentClose),
    momentum: percentageMove(closes.at(-12) || closes[0], currentClose),
    breakout: detectBreakout(currentClose, support, resistance),
    volumeRatio: currentVolumeRatio(volumes),
    support,
    resistance,
  });

  const probability = clamp(
    Math.round(50 + factors.reduce((sum, factor) => sum + factor.score * factor.weight, 0) * 7.5),
    1,
    99
  );

  return { probability };
}

function renderDashboard() {
  const { analytics, candles, symbol } = state;
  ui.probabilityScore.textContent = `${analytics.probability}%`;
  ui.signalBias.textContent = analytics.bias.title;
  ui.signalExplainer.textContent = analytics.bias.detail;
  ui.lastClose.textContent = formatCurrency(analytics.currentClose);
  ui.dailyChange.textContent = formatPercent(analytics.dailyChange);
  ui.dailyChange.className = analytics.dailyChange >= 0 ? "positive" : "negative";
  ui.rsiValue.textContent = analytics.rsiValue ? analytics.rsiValue.toFixed(1) : "--";
  ui.trendValue.textContent = formatPercent(analytics.trendPercent);
  ui.chartTitle.textContent =
    state.mode === "manual" ? "Manual data candlesticks" : `${symbol} daily candlesticks`;
  ui.strategyReturn.textContent = formatPercent(analytics.backtest.strategyReturn);
  ui.buyholdReturn.textContent = formatPercent(analytics.backtest.buyHoldReturn);
  ui.winRate.textContent = `${analytics.backtest.winRate.toFixed(0)}%`;
  ui.maxDrawdown.textContent = formatPercent(analytics.backtest.maxDrawdown);
  ui.endingEquity.textContent = `Ending equity ${formatCurrency(analytics.backtest.endingEquity)}`;

  renderGauge(analytics.probability);
  renderPatterns(analytics);
  renderFactors(analytics.factorScores);
  renderStrategies(analytics.strategies);
  renderOptions(analytics.options, analytics.annualVolatility, analytics.currentClose);
  renderChart(candles, analytics);
  renderEquityChart(analytics.backtest.equityCurve);
  renderTradeLog(analytics.backtest.trades);
  persistStrategySnapshot();
}

function renderStrategies(strategies) {
  strategyGrid.innerHTML = strategies
    .map(
      (strategy) => `
        <article class="strategy-card">
          <span class="strategy-badge">${strategy.badge}</span>
          <strong>${strategy.label}</strong>
          <p>${strategy.summary}</p>
          <p>${strategy.body}</p>
        </article>
      `
    )
    .join("");
}

function renderOptions(options, annualVolatility, spot) {
  if (!strikeInput.value) {
    strikeInput.value = roundTo(spot, 5).toFixed(2);
  }

  if (!volInput.value) {
    volInput.value = (annualVolatility * 100).toFixed(2);
  }

  ui.optionPrice.textContent = formatCurrency(options.callPrice);
  ui.deltaValue.textContent = options.delta.toFixed(3);
  ui.gammaValue.textContent = options.gamma.toFixed(4);
  ui.thetaValue.textContent = options.theta.toFixed(3);
  ui.vegaValue.textContent = options.vega.toFixed(3);
  ui.rhoValue.textContent = options.rho.toFixed(3);

  mathGrid.innerHTML = `
    <article class="math-card">
      <strong>S</strong>
      <p>${formatCurrency(spot)} current stock price.</p>
    </article>
    <article class="math-card">
      <strong>K</strong>
      <p>${formatCurrency(options.strike)} strike price.</p>
    </article>
    <article class="math-card">
      <strong>t</strong>
      <p>${options.time.toFixed(3)} years, based on ${options.daysToExpiry} days to expiry.</p>
    </article>
    <article class="math-card">
      <strong>r</strong>
      <p>${(options.rate * 100).toFixed(2)}% annual risk-free rate.</p>
    </article>
    <article class="math-card">
      <strong>Sigma</strong>
      <p>${(options.volatility * 100).toFixed(2)}% volatility input.</p>
    </article>
    <article class="math-card">
      <strong>d1 / d2</strong>
      <p>d1 = ${options.d1.toFixed(3)}, d2 = ${options.d2.toFixed(3)}.</p>
    </article>
  `;
}

function persistStrategySnapshot() {
  localStorage.setItem(
    SNAPSHOT_KEY,
    JSON.stringify({
      symbol: state.symbol,
      mode: state.mode,
      chartRange: state.chartRange,
      currentClose: state.analytics.currentClose,
      dailyChange: state.analytics.dailyChange,
      trendPercent: state.analytics.trendPercent,
      probability: state.analytics.probability,
      bias: state.analytics.bias,
      breakout: state.analytics.breakout,
      support: state.analytics.support,
      resistance: state.analytics.resistance,
      annualVolatility: state.analytics.annualVolatility,
      factorScores: state.analytics.factorScores,
      backtest: state.analytics.backtest,
      options: state.analytics.options,
      strategies: state.analytics.strategies,
      overallJudgment: state.analytics.overallJudgment,
      savedAt: new Date().toISOString(),
    })
  );
}

function renderSearchResults(matches) {
  if (!matches.length) {
    searchResults.innerHTML = "";
    return;
  }

  searchResults.innerHTML = matches
    .map(
      (match) => `
        <article class="search-result-card">
          <div class="search-result-copy">
            <strong>${match.symbol} - ${match.name}</strong>
            <p>${match.type} - ${match.region} - ${match.currency}</p>
          </div>
          <button class="ghost-button select-symbol-button" data-symbol="${match.symbol}" type="button">
            Use ${match.symbol}
          </button>
        </article>
      `
    )
    .join("");

  Array.from(document.querySelectorAll(".select-symbol-button")).forEach((button) => {
    button.addEventListener("click", () => {
      symbolInput.value = button.dataset.symbol;
      loadSymbol(button.dataset.symbol);
    });
  });
}

function renderGauge(probability) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progress = (probability / 100) * circumference;
  ui.gaugeFill.style.strokeDasharray = `${progress} ${circumference - progress}`;
}

function renderPatterns(analytics) {
  const patterns = [
    {
      title: analytics.breakout,
      body: `Support near ${formatCurrency(analytics.support)} and resistance near ${formatCurrency(analytics.resistance)}.`,
    },
    {
      title: analytics.trendPercent >= 0 ? "Primary trend up" : "Primary trend down",
      body: `The one-year move is ${formatPercent(analytics.trendPercent)} with MA20 ${
        analytics.ma20Series.at(-1) > analytics.ma50Series.at(-1) ? "above" : "below"
      } MA50.`,
    },
    {
      title:
        analytics.rsiValue < 35
          ? "RSI rebound zone"
          : analytics.rsiValue > 70
            ? "RSI stretched"
            : "RSI balanced",
      body: `RSI sits at ${analytics.rsiValue.toFixed(1)}, which helps shape the current probability score.`,
    },
  ];

  patternList.innerHTML = patterns
    .map(
      (pattern) => `
        <article class="pattern-card">
          <h3>${pattern.title}</h3>
          <p>${pattern.body}</p>
        </article>
      `
    )
    .join("");
}

function renderFactors(factors) {
  factorGrid.innerHTML = factors
    .map((factor) => {
      const strength = clamp(Math.round((Math.abs(factor.score) / 1.3) * 100), 8, 100);
      const directionClass = factor.score >= 0 ? "is-positive" : "is-negative";
      const directionLabel = factor.score >= 0 ? "Helping outlook" : "Hurting outlook";
      const effectLabel =
        Math.abs(factor.score) >= 1 ? "Strong effect" : Math.abs(factor.score) >= 0.5 ? "Moderate effect" : "Light effect";

      return `
        <article class="factor-card">
          <div class="factor-head">
            <h3>${factor.label}</h3>
            <strong class="${directionClass}">${directionLabel}</strong>
          </div>
          <p>${effectLabel}</p>
          <p>${factor.note}</p>
          <div class="factor-bar">
            <span class="${directionClass}" style="width:${strength}%"></span>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderTradeLog(trades) {
  if (!trades.length) {
    tradeLogBody.innerHTML = `
      <tr>
        <td colspan="5">No completed trades were triggered in the selected window.</td>
      </tr>
    `;
    return;
  }

  tradeLogBody.innerHTML = trades
    .slice(-8)
    .reverse()
    .map(
      (trade) => `
        <tr>
          <td>${formatDate(trade.entryDate)}</td>
          <td>${formatDate(trade.exitDate)}</td>
          <td>${formatCurrency(trade.entryPrice)}</td>
          <td>${formatCurrency(trade.exitPrice)}</td>
          <td class="${trade.returnPct >= 0 ? "positive" : "negative"}">${formatPercent(trade.returnPct)}</td>
        </tr>
      `
    )
    .join("");
}

function renderChart(candles, analytics) {
  const width = 960;
  const height = 460;
  const padding = { top: 26, right: 24, bottom: 30, left: 46 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const visibleCandles = candles.slice(-state.chartRange);
  const ma20 = analytics.ma20Series.slice(-state.chartRange);
  const ma50 = analytics.ma50Series.slice(-state.chartRange);
  const highs = visibleCandles.map((candle) => candle.high);
  const lows = visibleCandles.map((candle) => candle.low);
  const maxPrice = Math.max(...highs, analytics.resistance);
  const minPrice = Math.min(...lows, analytics.support);
  const y = (price) =>
    padding.top + ((maxPrice - price) / (maxPrice - minPrice || 1)) * innerHeight;
  const step = innerWidth / visibleCandles.length;
  const candleWidth = Math.max(4, step * 0.6);
  const gridLines = 5;

  let grid = "";
  for (let index = 0; index <= gridLines; index += 1) {
    const value = minPrice + ((maxPrice - minPrice) / gridLines) * index;
    const py = y(value);
    grid += `<line x1="${padding.left}" y1="${py}" x2="${width - padding.right}" y2="${py}" class="chart-grid-line" />`;
    grid += `<text x="12" y="${py + 4}" class="chart-axis-label">${formatCompactPrice(value)}</text>`;
  }

  const candlesMarkup = visibleCandles
    .map((candle, index) => {
      const x = padding.left + index * step + step / 2;
      const openY = y(candle.open);
      const closeY = y(candle.close);
      const highY = y(candle.high);
      const lowY = y(candle.low);
      const top = Math.min(openY, closeY);
      const bodyHeight = Math.max(2, Math.abs(closeY - openY));
      const className = candle.close >= candle.open ? "candle-up" : "candle-down";

      return `
        <g>
          <line x1="${x}" y1="${highY}" x2="${x}" y2="${lowY}" class="candle-wick ${className}" />
          <rect
            x="${x - candleWidth / 2}"
            y="${top}"
            width="${candleWidth}"
            height="${bodyHeight}"
            rx="1.5"
            class="candle-body ${className}"
          />
        </g>
      `;
    })
    .join("");

  const ma20Path = buildLinePath(ma20, y, step, padding.left);
  const ma50Path = buildLinePath(ma50, y, step, padding.left);
  const supportY = y(analytics.support);
  const resistanceY = y(analytics.resistance);

  chartRoot.innerHTML = `
    <rect x="0" y="0" width="${width}" height="${height}" class="chart-bg"></rect>
    ${grid}
    <line x1="${padding.left}" y1="${supportY}" x2="${width - padding.right}" y2="${supportY}" class="chart-support" />
    <line x1="${padding.left}" y1="${resistanceY}" x2="${width - padding.right}" y2="${resistanceY}" class="chart-resistance" />
    ${candlesMarkup}
    <path d="${ma20Path}" class="chart-ma20" />
    <path d="${ma50Path}" class="chart-ma50" />
    <text x="${width - 96}" y="${supportY - 8}" class="chart-axis-label">Support</text>
    <text x="${width - 110}" y="${resistanceY - 8}" class="chart-axis-label">Resistance</text>
  `;
}

function buildLinePath(values, yScale, step, startX) {
  let started = false;

  return values
    .map((value, index) => {
      if (value === null) {
        return null;
      }

      const command = started ? "L" : "M";
      started = true;
      return `${command} ${startX + index * step + step / 2} ${yScale(value)}`;
    })
    .filter(Boolean)
    .join(" ");
}

function renderEquityChart(equityCurve) {
  if (!equityCurve.length) {
    equityRoot.innerHTML = "";
    return;
  }

  const width = 960;
  const height = 240;
  const padding = { top: 10, right: 18, bottom: 24, left: 40 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const maxEquity = Math.max(...equityCurve.map((point) => point.equity));
  const minEquity = Math.min(...equityCurve.map((point) => point.equity));
  const x = (index) => padding.left + (index / (equityCurve.length - 1 || 1)) * innerWidth;
  const y = (equity) =>
    padding.top + ((maxEquity - equity) / (maxEquity - minEquity || 1)) * innerHeight;
  const path = equityCurve
    .map((point, index) => `${index === 0 ? "M" : "L"} ${x(index)} ${y(point.equity)}`)
    .join(" ");

  equityRoot.innerHTML = `
    <rect x="0" y="0" width="${width}" height="${height}" class="chart-bg"></rect>
    <path d="${path}" class="equity-path"></path>
    <text x="12" y="24" class="chart-axis-label">${formatCurrency(maxEquity)}</text>
    <text x="12" y="${height - 12}" class="chart-axis-label">${formatCurrency(minEquity)}</text>
  `;
}

function buildMockSeries(symbol, days) {
  const candles = [];
  let price = 100 + symbol.charCodeAt(0);
  let date = new Date();
  date.setDate(date.getDate() - days * 1.6);

  while (candles.length < days) {
    date.setDate(date.getDate() + 1);
    const weekday = date.getDay();

    if (weekday === 0 || weekday === 6) {
      continue;
    }

    const drift = Math.sin(candles.length / 17) * 1.4 + 0.25;
    const noise = (Math.random() - 0.5) * 3.2;
    const open = price;
    const close = Math.max(15, open + drift + noise);
    const high = Math.max(open, close) + Math.random() * 2.4;
    const low = Math.min(open, close) - Math.random() * 2.1;
    const volume = Math.round(800000 + Math.random() * 2200000);

    candles.push({
      date: date.toISOString().slice(0, 10),
      open,
      high,
      low,
      close,
      volume,
    });

    price = close;
  }

  return candles;
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
}

function normalPdf(value) {
  return Math.exp(-(value ** 2) / 2) / Math.sqrt(2 * Math.PI);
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

function percentageMove(start, end) {
  return ((end - start) / start) * 100;
}

function roundTo(value, step) {
  return Math.round(value / step) * step;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatCompactPrice(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function setLoading(isLoading, message = "") {
  state.loading = isLoading;
  document.body.classList.toggle("is-loading", isLoading);
  if (message) {
    messageBanner.textContent = message;
    messageBanner.classList.remove("is-error");
  }
}

function setMessage(message, isError = false) {
  messageBanner.textContent = message;
  messageBanner.classList.toggle("is-error", isError);
}
