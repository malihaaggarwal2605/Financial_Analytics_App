# BankLab | Indian bank stocks

**Group 9 – Fraud Analytics project**
**Team:** Maliha Aggarwal, Mansi Trivedi, Shubhi Dave and Aditi Jain
**Mentor:** Dr. Neha Chhabra Roy
**Live app:** https://financial-analytics-group-9.streamlit.app


RBL Bank gained **154.57%** over five years. Along the way, it fell **56.62%** from a previous peak. Combining it with Axis Bank reduced the worst drawdown to **33.70%** in a portfolio rebalanced daily to 40% RBL and 60% Axis.

BankLab compares RBL Bank, IDFC First Bank, Axis Bank and HDFC Bank over one and five years ending 18 December 2026. Both windows include the same final year.

![BankLab dashboard showing the growth of ₹100 and the five-year portfolio weights](docs/overview.png)

[Portfolio results](results/Portfolio_Optimisation_5Y_Results.xlsx) · [Trading results](results/Algo_Trading_5Y_Results.xlsx) · [ARDL estimates](results/ARDL_5Y_Results.xlsx) · [Python notebooks](notebooks)

## App pages

The menu follows the order of the analysis:

1. **Home**: what BankLab covers, headline results and the path through the app.
2. **Overview**: prices, growth of ₹100 and drawdowns of the four banks.
3. **Demo guide**: nine clickable steps for presenting the app in class.
4. **Data library**: workbooks, source tables, original notebook charts and model summaries.
5. **ARDL logic**: one chain of eight steps, **Return → Risk → AR → ARMA → Moving average → VAR → VECM → ARDL**. The new time-series models are computed by `timeseries.py` from the saved data in `data/`.
6. **Portfolio**: efficient frontier, optimal weights and the portfolio builder.
7. **Algorithmic trading**: SMA 12/26 and the filtered strategy against buy and hold.
8. **Investor analysis**: how the conclusions change between the 1-year and 5-year windows.

After editing anything in `src/` or `timeseries.py`, run `python build.py` to recompile `index.html`, which is the file the Streamlit app serves.

## How much RBL exposure was worth taking?

Using one year of returns, the long-only portfolio with the highest Sharpe ratio put every rupee into RBL. Over five years, the same calculation gave Axis the larger share.

| Five-year allocation | Annualised mean return | Annualised volatility | Sharpe ratio | Worst drawdown |
|---|---:|---:|---:|---:|
| 100% RBL | 28.46% | 43.02% | 0.511 | −56.62% |
| 50% RBL · 50% Axis | 23.25% | 28.58% | 0.586 | −36.56% |
| 40% RBL · 60% Axis | 22.20% | 26.58% | 0.591 | −33.70% |

The 50/50 split came within **0.005** of the best Sharpe ratio. The stronger reason to favour the 40/60 mix in this sample was its smaller drawdown. For a portfolio review, compare both allocations against the same loss limit before settling on weights.

## Which trading results survived costs?

The filtered strategy trades moving-average crossovers when momentum and volume confirm the signal. The table shows cumulative five-year returns. The cost scenario charges 0.10% on each entry and exit and leaves buy and hold unchanged.

| Bank | Buy and hold | Filtered strategy before costs | After 10 bps per side |
|---|---:|---:|---:|
| HDFC Bank | 31.39% | 38.72% | **35.02%** |
| RBL Bank | 154.57% | 159.27% | 154.13% |
| Axis Bank | 109.44% | 83.81% | 79.98% |
| IDFC First Bank | 79.77% | 17.77% | 15.44% |

**HDFC was the only bank still ahead after costs.** Its advantage narrowed to 3.63 percentage points across 14 trades. At 20 basis points per side the strategy was roughly level with buy and hold. At 21 it fell behind.

RBL warrants a different test. Its entire advantage disappeared at 10 basis points. Before adjusting the moving averages, check whether brokerage, taxes and execution costs together leave enough room for the strategy to work.

## How strong was the long-run relationship?

The ARDL models relate each bank’s log share price to its own history, the Nifty 50 and USD/INR. At the 5% significance level, the bounds test gave a lower threshold of 3.229 and an upper threshold of 4.322.

| Bank | One-year F-statistic | Five-year F-statistic | Five-year interpretation |
|---|---:|---:|---|
| Axis Bank | 3.617 | 6.054 | Evidence of cointegration |
| RBL Bank | 2.321 | 4.349 | Just above the upper bound |
| IDFC First Bank | 3.627 | 2.214 | Below the lower bound |
| HDFC Bank | 3.047 | 1.618 | Below the lower bound |

Axis had the clearest five-year result. RBL cleared the upper bound by only 0.027, so its long-run estimates deserve a second check with different lag lengths and sample dates. In the one-year window, the results for Axis and IDFC First were inconclusive. RBL and HDFC fell below the lower bound.

## What to test next

Estimate the weights and trading rules using only the first four years, freeze them, then evaluate the final year separately. Compare the portfolio with equal weights and each trading rule with buy and hold after costs. The current windows overlap, so comparing them cannot establish how either approach would perform on unseen data.

*Calculations use adjusted daily closes, 252 trading sessions per year and a 6.5% annual risk-free rate. Portfolio means are annualised arithmetic returns. Trading returns compound over the full period. Portfolio rebalancing costs are excluded.*

[Daily data](data) · [All workbooks and charts](results) · [Calculation methods](analysis.py)
