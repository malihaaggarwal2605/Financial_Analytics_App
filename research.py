"""
FA Project - Task 3: Bank Stock Analytics App
Integrates the Task 2 analyses (Portfolio Optimisation, ARDL, Algorithmic Trading) for
RBL Bank, IDFC First Bank, Axis Bank and HDFC Bank on 1-year and 5-year daily data.

Run locally:  streamlit run research.py
"""

import datetime as dt

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
from plotly.subplots import make_subplots
import streamlit as st

import analysis as A

st.set_page_config(
    page_title="Bank Stock Analytics - FA Project", page_icon="📈", layout="wide"
)

CMAP = {
    "RBL Bank": "#1f77b4",
    "IDFC First Bank": "#d62728",
    "Axis Bank": "#9467bd",
    "HDFC Bank": "#2ca02c",
    "Equal weight": "#ff7f0e",
    "Minimum variance": "#17becf",
    "Maximum Sharpe": "#8c564b",
    "Your portfolio": "#e377c2",
}
COLORS = {
    "RBL_Bank": "#1f77b4",
    "IDFC_First_Bank": "#d62728",
    "Axis_Bank": "#9467bd",
    "HDFC_Bank": "#2ca02c",
    "Equal weight": "#ff7f0e",
    "Minimum variance": "#17becf",
    "Maximum Sharpe": "#8c564b",
    "Your portfolio": "#e377c2",
}
L = A.LABEL


def pct(df, cols, d=2):
    return {c: f"{{:.{d}%}}" for c in cols if c in df.columns}


# -----------------------------------------------------------------------------
# Cached computations
# -----------------------------------------------------------------------------
@st.cache_data(show_spinner=False)
def get_data(source, years, end_date, fast, slow):
    if source == "saved":
        return A.load_saved(years)
    return A.load_live(years, end_date, fast=fast, slow=slow)


@st.cache_data(show_spinner=False)
def run_portfolio(prices, rf, custom_w):
    return A.portfolio_analysis(prices, rf, custom_w)


@st.cache_data(show_spinner=False)
def run_ardl(data):
    return A.ardl_analysis(data)


@st.cache_data(show_spinner=False)
def run_algo(frames, rf, cost):
    return A.algo_analysis(frames, rf, cost)


# -----------------------------------------------------------------------------
# Sidebar
# -----------------------------------------------------------------------------
st.sidebar.title("📈 Bank Stock Analytics")
st.sidebar.caption("Financial Analytics project - Task 2 analyses in one app")
src_label = st.sidebar.radio(
    "Data source",
    ["Project data (matches report)", "Live data from Yahoo Finance"],
    help="Project data is the exact data used in the Task 2 report (end date 18 Dec 2026). "
    "Live data downloads fresh prices and re-runs every analysis.",
)
source = "saved" if src_label.startswith("Project") else "live"
period = st.sidebar.radio("Period", ["1 Year", "5 Years"], horizontal=True)
years = 1 if period.startswith("1") else 5

end_date, fast, slow = A.PROJECT_END, 12, 26
if source == "live":
    end_date = str(
        st.sidebar.date_input(
            "End date", value=dt.date.today(), max_value=dt.date.today()
        )
    )
    with st.sidebar.expander("Strategy settings"):
        fast = st.number_input("Fast SMA (days)", 5, 50, 12)
        slow = st.number_input("Slow SMA (days)", 10, 200, 26)
        if fast >= slow:
            st.warning("Fast SMA should be shorter than slow SMA.")
            st.stop()

rf = st.sidebar.slider("Risk-free rate (% per year)", 0.0, 10.0, 6.5, 0.25) / 100
cost = (
    st.sidebar.number_input(
        "Transaction cost per trade (%)",
        0.0,
        1.0,
        0.0,
        0.05,
        help="0% matches the class sample and the report.",
    )
    / 100
)
st.sidebar.divider()
st.sidebar.markdown(
    "**Banks:** RBL Bank, IDFC First Bank, Axis Bank, HDFC Bank  \n"
    "**Market variables:** Nifty 50, USD/INR"
)

try:
    with st.spinner("Loading data..."):
        D = get_data(source, years, end_date, int(fast), int(slow))
except Exception as e:
    st.error(
        f"Could not download live data ({e}). Switch to **Project data** in the sidebar."
    )
    st.stop()

prices = D["prices"]
start_d, end_d = prices.index[0].date(), prices.index[-1].date()

# -----------------------------------------------------------------------------
# Header
# -----------------------------------------------------------------------------
st.title("Bank Stock Analytics: Portfolio Optimisation, ARDL & Algorithmic Trading")
st.markdown(
    f"**{period} window:** {start_d:%d %b %Y} to {end_d:%d %b %Y} &nbsp;|&nbsp; **{len(prices)} trading days** "
    f"&nbsp;|&nbsp; Source: {'project data (as in the report)' if source == 'saved' else 'Yahoo Finance (live)'} "
    f"&nbsp;|&nbsp; Risk-free rate {rf:.2%}"
)

tab0, tab1, tab2, tab3, tab4 = st.tabs(
    [
        "🏠 Overview",
        "💼 Portfolio Optimisation",
        "📉 ARDL Model",
        "🤖 Algo Trading",
        "ℹ️ About",
    ]
)

# =============================================================================
# OVERVIEW
# =============================================================================
with tab0:
    po = run_portfolio(prices, rf, None)
    a = po["asset"]
    cols = st.columns(4)
    for c, b in zip(cols, A.BANKS):
        tot = prices[b].iloc[-1] / prices[b].iloc[0] - 1
        c.metric(
            L[b], f"₹{prices[b].iloc[-1]:,.2f}", f"{tot:+.1%} over {period.lower()}"
        )
    reb = prices / prices.iloc[0] * 100
    fig = px.line(
        reb.rename(columns=L),
        color_discrete_map=CMAP,
        labels={"value": "Index (start = 100)", "Date": "", "variable": "Bank"},
        title="Share prices rebased to 100",
    )
    fig.update_layout(height=430, legend_title_text="")
    st.plotly_chart(fig, width="stretch")
    st.subheader("Key statistics")
    show = a.rename(index=L)
    st.dataframe(
        show.style.format(
            {
                **pct(show, ["Annualised return", "Annualised risk", "Max drawdown"]),
                "Sharpe ratio": "{:.2f}",
                "Skewness": "{:.2f}",
                "Excess kurtosis": "{:.2f}",
            }
        ),
        width="stretch",
    )
    best = a["Sharpe ratio"].idxmax()
    st.info(
        f"Highest risk-adjusted return: **{L[best]}** (Sharpe {a.loc[best, 'Sharpe ratio']:.2f}). "
        f"Lowest risk: **{L[a['Annualised risk'].idxmin()]}** ({a['Annualised risk'].min():.1%} a year)."
    )

# =============================================================================
# PORTFOLIO OPTIMISATION
# =============================================================================
with tab1:
    st.header("Portfolio Optimisation (Markowitz, long-only)")
    st.caption(
        "Annual return = mean daily return x 252; risk = daily standard deviation x √252. Weights between 0% and 100%, summing to 100%."
    )
    with st.expander("🎛️ Build your own portfolio", expanded=False):
        use_custom = st.checkbox(
            "Show my portfolio on the charts and tables", value=False
        )
        cc = st.columns(4)
        cw = [
            cc[i].slider(L[b], 0, 100, 25, 5, key=f"w_{b}")
            for i, b in enumerate(A.BANKS)
        ]
        if sum(cw) == 0:
            use_custom = False
            st.caption("Give at least one bank a weight above 0%.")
        elif use_custom:
            st.caption(
                f"Weights are rescaled to sum to 100% (current total {sum(cw)}%)."
            )
    po = run_portfolio(prices, rf, tuple(cw) if use_custom else None)
    tbl = po["table"]

    c1, c2 = st.columns([3, 2])
    with c1:
        fig = go.Figure()
        cl = po["cloud"]
        fig.add_trace(
            go.Scatter(
                x=cl.Risk,
                y=cl.Return,
                mode="markers",
                name="Random portfolios",
                marker=dict(
                    size=3,
                    color=cl.Sharpe,
                    colorscale="Viridis",
                    showscale=True,
                    colorbar=dict(title="Sharpe"),
                ),
                hoverinfo="skip",
            )
        )
        fr = po["frontier"]
        fig.add_trace(
            go.Scatter(
                x=fr.Risk,
                y=fr.Return,
                mode="lines",
                name="Efficient frontier",
                line=dict(color="blue", width=3),
            )
        )
        ms = tbl.loc["Maximum Sharpe"]
        xs = np.linspace(
            0, max(fr.Risk.max(), po["asset"]["Annualised risk"].max()) * 1.05, 50
        )
        fig.add_trace(
            go.Scatter(
                x=xs,
                y=rf + ms["Sharpe ratio"] * xs,
                mode="lines",
                name="Capital allocation line",
                line=dict(color="darkgreen", dash="dash"),
            )
        )
        for k in tbl.index:
            fig.add_trace(
                go.Scatter(
                    x=[tbl.loc[k, "Annualised risk"]],
                    y=[tbl.loc[k, "Annualised return"]],
                    mode="markers",
                    name=k,
                    marker=dict(
                        size=16,
                        color=COLORS[k],
                        symbol="star" if k == "Maximum Sharpe" else "diamond",
                        line=dict(width=1, color="black"),
                    ),
                )
            )
        for b in A.BANKS:
            fig.add_trace(
                go.Scatter(
                    x=[po["asset"].loc[b, "Annualised risk"]],
                    y=[po["asset"].loc[b, "Annualised return"]],
                    mode="markers+text",
                    text=[L[b]],
                    textposition="top center",
                    showlegend=False,
                    marker=dict(size=10, color="black"),
                )
            )
        fig.update_layout(
            title="Efficient frontier",
            xaxis_title="Annualised risk",
            yaxis_title="Annualised return",
            xaxis_tickformat=".0%",
            yaxis_tickformat=".0%",
            height=520,
            legend=dict(orientation="h", y=-0.15),
        )
        st.plotly_chart(fig, width="stretch")
    with c2:
        wcols = [c for c in tbl.columns if c.endswith("(%)")]
        wdf = tbl[wcols].rename(columns=lambda c: c.replace(" (%)", ""))
        fig = px.bar(
            wdf,
            barmode="stack",
            color_discrete_map=CMAP,
            title="Portfolio weights (%)",
            labels={"value": "Weight (%)", "Portfolio": "", "variable": "Bank"},
        )
        fig.update_layout(height=520, legend_title_text="")
        st.plotly_chart(fig, width="stretch")

    st.subheader("Portfolio comparison")
    st.dataframe(
        tbl.style.format(
            {
                **pct(tbl, ["Annualised return", "Annualised risk"]),
                "Sharpe ratio": "{:.2f}",
                **{c: "{:.1f}" for c in wcols},
            }
        ),
        width="stretch",
    )
    w_ms = po["weights"]["Maximum Sharpe"]
    if w_ms.max() > 0.999:
        st.warning(
            f"The maximum-Sharpe portfolio is a **corner solution: 100% {L[A.BANKS[int(np.argmax(w_ms))]]}**. "
            "One stock's risk-adjusted return is so far above the others that no mix improves it - a concentrated, single-stock result."
        )
    mv_risk = tbl.loc["Minimum variance", "Annualised risk"]
    st.success(
        f"Diversification: the minimum-variance portfolio's risk ({mv_risk:.1%}) is below the least risky single bank "
        f"({po['asset']['Annualised risk'].min():.1%})."
    )

    c1, c2 = st.columns(2)
    with c1:
        corr = po["corr"].rename(index=L, columns=L)
        fig = px.imshow(
            corr,
            text_auto=".2f",
            color_continuous_scale="RdYlBu_r",
            zmin=-1,
            zmax=1,
            title="Correlation of daily returns",
        )
        fig.update_layout(height=430)
        st.plotly_chart(fig, width="stretch")
    with c2:
        fig = px.line(
            po["cum"].rename(columns=L),
            color_discrete_map=CMAP,
            title="Cumulative returns",
            labels={"value": "", "Date": "", "variable": ""},
        )
        fig.update_layout(height=430, yaxis_tickformat=".0%")
        st.plotly_chart(fig, width="stretch")
    fig = px.line(
        po["draw"].rename(columns=L),
        color_discrete_map=CMAP,
        title="Drawdowns (fall from previous peak)",
        labels={"value": "", "Date": "", "variable": ""},
    )
    fig.update_layout(height=380, yaxis_tickformat=".0%")
    st.plotly_chart(fig, width="stretch")
    st.subheader("Downside risk")
    rk = po["risk"].rename(index=L)
    st.dataframe(rk.style.format(pct(rk, list(rk.columns))), width="stretch")
    st.caption(
        "VaR 95%: daily loss exceeded on only 5% of days. ES 95%: average loss on those worst days."
    )

# =============================================================================
# ARDL
# =============================================================================
with tab2:
    st.header("ARDL Model: banks vs Nifty 50 and USD/INR")
    st.caption(
        "Log prices; lag order chosen by AIC (max 4); bounds test (Pesaran-Shin-Smith, case 3) for a long-run relationship."
    )
    with st.spinner("Estimating ARDL models..."):
        ar = run_ardl(D["ardl"])
    st.markdown(
        f"Observations: **{len(D['ardl'])}** (days on which all six series are available)."
    )

    st.subheader("1. Unit-root (ADF) tests")
    adf = ar["adf"]
    ok = (
        adf.loc[~adf.Series.str.contains("Delta"), "Stationary (5%)"] == "No"
    ).all() and (
        adf.loc[adf.Series.str.contains("Delta"), "Stationary (5%)"] == "Yes"
    ).all()
    st.dataframe(
        adf.style.format({"ADF Statistic": "{:.3f}", "p-value": "{:.4f}"}),
        width="stretch",
        hide_index=True,
        height=36 * (len(adf) + 1) + 3,
    )
    (st.success if ok else st.warning)(
        "All series are I(1): non-stationary in levels, stationary in first differences - ARDL bounds testing is valid."
        if ok
        else "Not every series is cleanly I(1); interpret the bounds test with care."
    )

    st.subheader("2. Bounds test - is there a long-run relationship?")
    bt = ar["bounds"]

    def colour(v):
        return (
            "color: green; font-weight: bold"
            if v == "Evidence of cointegration"
            else ("color: #b8860b" if v == "Inconclusive" else "")
        )

    st.dataframe(
        bt.assign(Bank=bt.Bank.map(L))
        .style.format(
            {
                "F-statistic": "{:.3f}",
                "Lower bound (5%)": "{:.3f}",
                "Upper bound (5%)": "{:.3f}",
            }
        )
        .map(colour, subset=["Conclusion"]),
        width="stretch",
        hide_index=True,
    )
    st.caption(
        "F above the upper bound = cointegration; below the lower bound = none; in between = inconclusive."
    )

    bank = st.selectbox(
        "Choose a bank for details",
        A.BANKS,
        format_func=lambda b: L[b],
        key="ardl_bank",
    )
    m = ar["models"].set_index("Bank").loc[bank]
    c = st.columns(4)
    c[0].metric("ARDL order (bank, Nifty, USD/INR)", m["ARDL order"])
    c[1].metric("AIC", f"{m['AIC']:.1f}")
    c[2].metric("Observations", int(m["Nobs"]))
    concl = bt.set_index("Bank").loc[bank, "Conclusion"]
    c[3].metric(
        "Bounds test",
        concl.replace("Evidence of cointegration", "Cointegrated").replace(
            "No evidence of cointegration", "Not cointegrated"
        ),
    )

    lg = ar["log"][bank]
    fv = ar["fitted"][bank]
    fig = go.Figure(
        [
            go.Scatter(x=lg.index, y=lg, name="Actual (log price)"),
            go.Scatter(x=fv.index, y=fv, name="Fitted", line=dict(dash="dash")),
        ]
    )
    fig.update_layout(
        title=f"{L[bank]}: actual vs fitted", height=400, yaxis_title="Log price"
    )
    st.plotly_chart(fig, width="stretch")
    st.caption(
        "R-squared is close to 1 because today's price is almost the same as yesterday's - it does not mean the model explains everything."
    )

    cf = ar["coefs"][ar["coefs"].Bank == bank].drop(columns="Bank")
    st.markdown("**Coefficients** (Nifty50.L0 = same-day effect of the Nifty)")
    st.dataframe(
        cf.style.format(
            {
                "Coefficient": "{:.4f}",
                "Std error": "{:.4f}",
                "t-statistic": "{:.2f}",
                "p-value": "{:.4f}",
            }
        ),
        width="stretch",
        hide_index=True,
    )
    if "Nifty50.L0" in cf["Variable"].values:
        nif = cf.set_index("Variable").loc["Nifty50.L0", "Coefficient"]
        st.info(
            f"A 1% move in the Nifty 50 goes with about a **{nif:.2f}%** move in {L[bank]}'s share price on the same day."
        )

    c1, c2 = st.columns(2)
    with c1:
        st.markdown("**Long-run coefficients**")
        lr = ar["longrun"][ar["longrun"].Bank == bank].drop(columns="Bank")
        st.dataframe(
            lr.style.format({"Long-run coefficient": "{:.4f}"}),
            width="stretch",
            hide_index=True,
        )
    with c2:
        st.markdown("**Error correction (speed of adjustment)**")
        ec = ar["ecm"]
        if not ec.empty:
            ec = ec[ec.Bank == bank]
        if len(ec):
            e = ec.iloc[0]
            st.dataframe(
                ec.drop(columns="Bank").style.format(
                    {"Adjustment coefficient": "{:.4f}", "p-value": "{:.4f}"}
                ),
                width="stretch",
                hide_index=True,
            )
            if e["Interpretable"] == "Yes" and -1 < e["Adjustment coefficient"] < 0:
                hl = np.log(0.5) / np.log(1 + e["Adjustment coefficient"])
                st.success(
                    f"About {-e['Adjustment coefficient']:.1%} of any gap from the long-run level closes each day (half-life ≈ {hl:.0f} trading days)."
                )
            else:
                st.caption(
                    "Not interpreted: cointegration is not confirmed for this bank in this window."
                )

    st.subheader("3. Diagnostics")
    dg = ar["diag"].assign(Bank=ar["diag"].Bank.map(L))
    st.dataframe(
        dg.style.format({c: "{:.4f}" for c in dg.columns if c != "Bank"}),
        width="stretch",
        hide_index=True,
    )
    st.caption(
        "p > 0.05 is good for Ljung-Box (no autocorrelation), ARCH LM (no volatility clustering) and CUSUM (stable). "
        "Jarque-Bera p < 0.05 means non-normal residuals, typical of daily stock data. Durbin-Watson near 2 = no autocorrelation."
    )

# =============================================================================
# ALGO TRADING
# =============================================================================
with tab3:
    st.header("Algorithmic Trading Back-test")
    st.caption(
        f"Strategy A: SMA {fast}/{slow} crossover, always long or short (class sample). "
        f"Strategy B: SMA {fast}/{slow} crossover confirmed by MACD, RSI(14) and volume; long or cash. "
        "Trades execute the day after the signal (no look-ahead)."
    )
    al = run_algo(D["algo"], rf, cost)
    rows = []
    for b in A.BANKS:
        m = al[b]["metrics"]
        s = al[b]["summary"]
        rows.append(
            {
                "Bank": L[b],
                "Buy & Hold (%)": m.loc["Buy & Hold", "Total return (%)"],
                "Strategy A (%)": m.loc[
                    "A. Baseline SMA long/short", "Total return (%)"
                ],
                "Strategy B (%)": m.loc["B. Filtered long-only", "Total return (%)"],
                "B beats B&H": (
                    "✅"
                    if m.loc["B. Filtered long-only", "Total return (%)"]
                    > m.loc["Buy & Hold", "Total return (%)"]
                    else "❌"
                ),
                "Trades (B)": s["Trades taken"],
                "Win rate B (%)": s["Win rate (%)"],
                "Time invested B (%)": s["Time invested (%)"],
            }
        )
    summ = pd.DataFrame(rows)
    st.subheader("All banks - total return over the window")
    st.dataframe(
        summ.style.format({c: "{:.2f}" for c in summ.columns if "(%)" in c}),
        width="stretch",
        hide_index=True,
    )

    bank = st.selectbox(
        "Choose a bank", A.BANKS, format_func=lambda b: L[b], key="algo_bank"
    )
    d = al[bank]["frame"]
    met = al[bank]["metrics"]
    k = st.columns(3)
    k[0].metric("Buy & Hold", f"{met.loc['Buy & Hold', 'Total return (%)']:.2f}%")
    k[1].metric(
        "Strategy A",
        f"{met.loc['A. Baseline SMA long/short', 'Total return (%)']:.2f}%",
        f"{met.loc['A. Baseline SMA long/short', 'Total return (%)'] - met.loc['Buy & Hold', 'Total return (%)']:+.2f} pts vs B&H",
    )
    k[2].metric(
        "Strategy B",
        f"{met.loc['B. Filtered long-only', 'Total return (%)']:.2f}%",
        f"{met.loc['B. Filtered long-only', 'Total return (%)'] - met.loc['Buy & Hold', 'Total return (%)']:+.2f} pts vs B&H",
    )

    fig = make_subplots(
        rows=3,
        cols=1,
        shared_xaxes=True,
        row_heights=[0.55, 0.22, 0.23],
        vertical_spacing=0.04,
        subplot_titles=("Price, moving averages and signals", "MACD", "RSI (14)"),
    )
    fig.add_trace(
        go.Scatter(
            x=d.index, y=d.Close, name="Close", line=dict(color="black", width=1)
        ),
        1,
        1,
    )
    fig.add_trace(
        go.Scatter(
            x=d.index, y=d.Fast_MA, name=f"SMA {fast}", line=dict(color="dodgerblue")
        ),
        1,
        1,
    )
    fig.add_trace(
        go.Scatter(
            x=d.index, y=d.Slow_MA, name=f"SMA {slow}", line=dict(color="darkorange")
        ),
        1,
        1,
    )
    bu, se = d[d.Signal == 1], d[d.Signal == -1]
    fig.add_trace(
        go.Scatter(
            x=bu.index,
            y=bu.Close,
            mode="markers",
            name="Buy signal",
            marker=dict(symbol="triangle-up", size=13, color="green"),
        ),
        1,
        1,
    )
    fig.add_trace(
        go.Scatter(
            x=se.index,
            y=se.Close,
            mode="markers",
            name="Sell signal",
            marker=dict(symbol="triangle-down", size=13, color="red"),
        ),
        1,
        1,
    )
    fig.add_trace(
        go.Scatter(x=d.index, y=d.MACD, name="MACD", line=dict(color="blue", width=1)),
        2,
        1,
    )
    fig.add_trace(
        go.Scatter(
            x=d.index,
            y=d.MACD_Signal,
            name="MACD signal",
            line=dict(color="red", width=1),
        ),
        2,
        1,
    )
    fig.add_trace(
        go.Scatter(x=d.index, y=d.RSI, name="RSI", line=dict(color="purple", width=1)),
        3,
        1,
    )
    for lvl, c_ in ((70, "red"), (30, "green")):
        fig.add_hline(y=lvl, line=dict(color=c_, dash="dash", width=1), row=3, col=1)
    fig.update_layout(
        height=780, margin=dict(t=110), legend=dict(orientation="h", y=1.13, x=0)
    )
    st.plotly_chart(fig, width="stretch")

    eq = pd.DataFrame(
        {
            "Buy & Hold": d.BuyHold_Equity,
            "A. Baseline SMA long/short": d.Baseline_Equity,
            "B. Filtered long-only": d.Strategy_Equity,
        }
    )
    fig = px.line(
        eq,
        title="Growth of ₹1 invested",
        labels={"value": "₹", "Date": "", "variable": ""},
        color_discrete_map={
            "Buy & Hold": "grey",
            "A. Baseline SMA long/short": "green",
            "B. Filtered long-only": "blue",
        },
    )
    fig.update_layout(height=420)
    st.plotly_chart(fig, width="stretch")

    st.subheader("Performance measures")
    st.dataframe(met.style.format("{:.2f}"), width="stretch")
    st.subheader("Trade log - Strategy B")
    tl = al[bank]["trades"]
    if len(tl):
        st.dataframe(
            tl.style.format({"Trade return (%)": "{:.2f}"}),
            width="stretch",
            hide_index=True,
        )
    else:
        st.write("No trades in this window.")
    if al[bank]["summary"]["Trades taken"] < 5:
        st.warning(
            "Fewer than 5 trades: the result depends on very few trades and is not statistically reliable."
        )

# =============================================================================
# ABOUT
# =============================================================================
with tab4:
    st.header("About this app")
    st.markdown("""
This app brings together the three Task 2 analyses of the Financial Analytics project for **RBL Bank, IDFC First Bank,
Axis Bank and HDFC Bank**, on 1-year and 5-year daily data.

| Analysis | Method |
|---|---|
| Portfolio optimisation | Markowitz mean-variance, long-only, fully invested (SLSQP); equal-weight, minimum-variance and maximum-Sharpe portfolios; efficient frontier; VaR / ES; drawdowns |
| ARDL | Log prices of each bank vs Nifty 50 and USD/INR; ADF tests; AIC lag selection (max 4); bounds test (case 3); long-run coefficients and error correction; Ljung-Box, ARCH, Jarque-Bera, Durbin-Watson, CUSUM |
| Algorithmic trading | Strategy A: SMA crossover long/short; Strategy B: SMA crossover + MACD + RSI + volume filters, long-only; next-day execution; Sharpe, drawdown, win rate |

**Data.** *Project data* is the exact data used in the Task 2 report (Yahoo Finance adjusted close through 18 December 2026). The
solver may converge at a different subset of frontier targets. *Live data* downloads the latest prices from Yahoo Finance and re-runs everything.

**Settings.** Risk-free rate and transaction cost can be changed in the sidebar (report: 6.5% and 0%). Returns are annualised with 252 trading days.

*For education only - not investment advice.*
""")
