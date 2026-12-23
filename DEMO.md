# BankLab | Six-minute classroom demonstration

Before class, open the private app, save a local copy of `index.html` and test it once in a browser. Select **Reset workspace**. The **Demo guide** page (third in the menu) has nine steps in the same order as the menu, and each step loads a fresh starting view. To preserve a custom run, move between sections with the sidebar instead.

### 0:00–0:45 • Why compare two windows?

> We asked whether the choice of historical sample changes the portfolio, the relationship with market variables and the result of a trading rule. Each sample ends on 18 December 2026.

Start on **Overview → 5Y**. Hover over the growth of ₹100 and switch to **Drawdown**. RBL ended with a gain of about 155%, yet at one stage lost more than half its previous peak value. Explain why a final return can conceal a difficult holding period.

### 0:45–2:00 • Change the portfolio

1. Open **Portfolio → Portfolio builder**. Keep the risk-free rate at 6.5%. Choose **1Y**, then **Max Sharpe**. The long-only allocation is 100% RBL.
2. Select **5Y** and press **Max Sharpe** again. The builder preserves manual weights until you choose a new allocation. The new split is approximately 40% RBL and 60% Axis.
3. Compare the five-year maximum Sharpe result with minimum variance. The annualised arithmetic mean falls from 22.20% to 12.21% while volatility falls from 26.58% to 18.82%.
4. Change one weight. Show how the others adjust and how the rupee value responds.

> The optimal allocation depends on the objective and the period used to estimate returns and correlations. With just four banks, even a diversified allocation retains exposure to the banking sector.

### 2:00–3:20 • Test a long-run relationship

Under **ARDL logic**, walk through Return, Risk, AR, ARMA, Moving average, VAR and VECM, then open step 8, **ARDL**, select **RBL Bank** and **5Y**. Compare fitted and actual log prices. Explain that today's observed market inputs and earlier prices help explain today's price. Open **ADF & bounds**.

> At 5%, RBL's F statistic of 4.3494 barely clears the upper bound of 4.3223. Axis clears it by more at 6.0541. In the one-year sample, none clears the upper bound. Two results are inconclusive.

Select **Refit model**, change the bank lag order and click **Fit model**. Compare AIC and RMSE. Restore the AIC choice. The alternative fit affects this experiment only. A close historical fit does not establish forecast accuracy or causality.

### 3:20–4:45 • Put the trading rule under pressure

Open **Algorithmic trading → 5Y → HDFC Bank**. Keep the 12- and 26-day averages. Compare the passive line with the long/short rule and the filtered long-only rule.

> HDFC's filtered strategy made 38.72% over the full window versus 31.39% from holding. Those are cumulative returns before costs. We can test how much of that advantage survives trading expenses.

Set **Cost (bps)** to **10** and press **Run backtest**. Strategy B falls to about **35.02%**. Ten basis points is 0.10% per side. Open **Signals & filters**, then **Trade log**. There are 14 held periods. A signal changes exposure for the next daily return. Select **Reset** before comparing the original results.

### 4:45–5:30 • Show a counterexample

Open **Investor analysis**. The five-year filtered result for IDFC First was 17.77%, well below its 79.77% buy-and-hold return. The same strategy beat buy and hold over one year. The two windows overlap, so they are not independent validation samples.

### 5:30–6:00 • Show the evidence

Go to **Data library**. Select a workbook table, download the Excel results and open **Original charts**. If asked about the Python work, open the six notebooks in the private GitHub repository on your own screen.

> The results are historical and depend on the sample and assumptions. A next step would be to estimate the model on earlier dates and evaluate it on later, unseen dates.

## Questions to expect

**Why is the random-search optimum different from maximum Sharpe?** The sampled objective minimises daily volatility minus daily mean. Maximum Sharpe maximises annualised excess return divided by annualised volatility.

**Why do the unconstrained weights exceed 100%?** Short positions finance larger positive holdings. Review signed weights and net exposure together. Long-only examples prohibit negative weights.

**What does an inconclusive bounds test mean?** The statistic lies between the lower and upper critical values. The test cannot settle whether a long-run relationship exists.

**Can you repeat this without internet?** Open the saved HTML. The same project snapshot, scenario calculations and downloads are embedded.
