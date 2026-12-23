# How BankLab works

[Overview and upload guide](../README.md) · [Classroom walkthrough](../DEMO.md)

## Data trail

The application uses the project's saved daily observations. Both samples end on 18 December 2026. No external price feed is required for the classroom app.

| Window | First trading date | Price rows | Return rows | Aligned ARDL rows | Fitted rows after holdback |
|---|---|---:|---:|---:|---:|
| 1Y | 19 Dec 2025 | 246 | 245 | 244 | 240 |
| 5Y | 20 Dec 2021 | 1,236 | 1,235 | 1,231 | 1,227 |

- **notebooks** contains the six original notebooks, one for each analysis and horizon.
- **data** contains aligned bank prices, macro data and saved trading indicators from the submitted Python project.
- **results** holds the six unmodified Excel exports, 26 supporting CSVs, two model summaries and the original images in two chart archives. The Data library exports original workbooks and converts each worksheet to CSV on demand. Worksheet CSV files preserve values, with dates normalised for readability.
- **analysis.py** adapts the project's Python analysis engine. **research.py** is its optional research interface. Its live mode requires internet access, the external provider and the extra research dependencies. Results in that mode may change.
- **build.py** reads these workbooks and data, generates seeded candidate portfolios and embeds the interface, font, plots and downloads into **index.html**. **streamlit_app.py** serves that same application. The hosted and offline versions perform scenario calculations in the browser.
- **src** contains the page template, styles, chart helpers and analysis modules. **vendor** includes Apache ECharts, Manrope and their licence files.

## Interpretation

### Portfolio optimisation

Daily returns use adjusted close ratios less one. Annual mean and covariance use 252 sessions. Volatility is the square root of portfolio variance. The Sharpe ratio uses annual excess return over the risk-free rate divided by volatility. The submitted portfolios use 6.5%. Portfolio wealth assumes daily rebalancing to constant weights, without costs. Arithmetic annualised mean and compounded total return measure different quantities.

The builder considers the possible subsets of four banks for a long-only solution. It normalises weights to 100%. Changing the horizon or risk-free rate lets the same weights be compared under new assumptions. Press Max Sharpe again to recompute the weights. The capital input affects rupee values only. The workbook starts drawdown measurement with its first return. The interactive builder also includes initial wealth as a potential high.

The main efficient frontier uses the saved constrained optimisation results. The random portfolio exploration samples 10,000 Dirichlet weights with seed 123. The sampled frontier uses a further 1,500 candidates. Its optimum minimises daily standard deviation less daily mean. Concentration is the sum of squared weights. A perfectly balanced four-stock portfolio scores 0.25. A single-stock allocation scores 1.

### ARDL

The dependent variable is the log adjusted bank price. Potential regressors are log Nifty 50 and log USD/INR. The model selection exercise uses AIC with a maximum of four lags and a common four-row holdback. Refit model estimates a user-selected equation using a QR least-squares calculation. It keeps the same estimation sample. Omitting both external variables produces an autoregression. RMSE is in log units.

Bounds results use the submitted companion unrestricted error correction model with an unrestricted intercept and no trend. Its order can differ from the AIC-selected model. Review the ADF results before interpreting bounds, because an I(2) series would invalidate the usual decision rule. The custom fit does not change the saved bounds, error correction or diagnostics. A fitted path uses observed inputs. Forecasting performance requires evaluation on unseen data.

### Trading

The project uses 12- and 26-session averages. A is a long/short rule. B enters or exits only at a crossover confirmed by the MACD signal, RSI filter and volume above 70% of its 20-session mean. It holds the previous position between signals. No short position is opened by B. Exposure changes for the following close-to-close return.

Costs are basis points per unit of absolute position change. A switch from long to short costs twice a change from cash to long. A final position is marked to the last price with no forced closing charge. The buy-and-hold benchmark is frictionless. Changing SMA lengths warms up the new averages inside the selected window and retains the original MACD, RSI and volume inputs. Results from new settings are simulations. The default uses the supplied pre-window indicators.

## Rebuild and verify

Use Python 3.12 in the project root. For Windows PowerShell, create and activate an environment first.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-research.txt
python build.py
python -m streamlit run research.py
```

The last command launches the optional research dashboard. Stop the server with Ctrl+C before running the other checks. The classroom entry point is always **streamlit_app.py**.

```bash
python replay.py
python verify_replay.py "PATH_PRINTED_BY_REPLAY"
```

Replace the quoted placeholder with the replay directory printed by the first command. Replay runs the notebook code in temporary folders. The saved trading indicators supply warm-up history unavailable in the within-window closing prices. Replay checks the subsequent trading logic and performance, without independently sourcing that earlier history.

All six workbook comparisons passed at an absolute or relative tolerance of 0.000001, except for the separate frontier check. The constrained solver retained 92 and 86 successful points on replay, compared with 96 and 88 in the respective 1Y and 5Y submissions. The checker separately validates the Sharpe calculation for each replayed frontier point. It does not assert identical coordinate sets. The dashboard uses the original submitted frontier.

### Automated tests

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
python tests/verify_models.py
python tests/scenarios.py
python tests/classroom.py
python tests/live.py
```

The browser tests cover all 20 views, six viewport widths, both horizons, form controls, downloads and image decoding. Model checks compare the browser with the workbooks and Python. The scenario test evaluates 144 lag settings for each of eight bank-window combinations and four custom SMA pairs. The classroom test starts a local Streamlit server. Add `--paced` to include presentation pauses. The optional dashboard test uses saved data only.

Commit the regenerated HTML with any change to the source, data or workbooks. Do not commit virtual environments, credentials or temporary replay folders.
