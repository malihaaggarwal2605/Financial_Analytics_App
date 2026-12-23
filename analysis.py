"""
Analysis engine for the Task 2 app.
The methods are the same as the group's Task 2 notebooks (Portfolio_Optimisation, ARDL_Analysis, Algo_Trading),
with small differences possible in solver convergence on different platforms.
"""

import os
import numpy as np
import pandas as pd
from scipy.optimize import minimize

BANKS = ["RBL_Bank", "IDFC_First_Bank", "Axis_Bank", "HDFC_Bank"]
LABEL = {
    "RBL_Bank": "RBL Bank",
    "IDFC_First_Bank": "IDFC First Bank",
    "Axis_Bank": "Axis Bank",
    "HDFC_Bank": "HDFC Bank",
    "Nifty50": "Nifty 50",
    "USDINR": "USD/INR",
}
TICKERS = {
    "RBL_Bank": "RBLBANK.NS",
    "IDFC_First_Bank": "IDFCFIRSTB.NS",
    "Axis_Bank": "AXISBANK.NS",
    "HDFC_Bank": "HDFCBANK.NS",
    "Nifty50": "^NSEI",
    "USDINR": "INR=X",
}
MACRO = ["Nifty50", "USDINR"]
TRADING_DAYS = 252
PROJECT_END = "2026-12-18"
DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")


# =============================================================================
# DATA
# =============================================================================
def _read(path):
    df = pd.read_csv(path, index_col=0, parse_dates=True)
    df.index = pd.to_datetime(df.index).tz_localize(None)
    return df.sort_index()


def load_saved(years):
    """Project data saved from the Task 2 notebooks (end date 18 Dec 2026)."""
    d = os.path.join(DATA_DIR, f"{years}Y")
    prices = _read(os.path.join(d, "prices.csv"))[BANKS]
    ardl = _read(os.path.join(d, "ardl_data.csv"))[BANKS + MACRO]
    algo = {b: _read(os.path.join(d, f"algo_{b}.csv")) for b in BANKS}
    return {"prices": prices, "ardl": ardl, "algo": algo, "source": "saved"}


def _download(ticker, start, end):
    import yfinance as yf

    d = yf.download(
        ticker,
        start=start.strftime("%Y-%m-%d"),
        end=(end + pd.Timedelta(days=1)).strftime("%Y-%m-%d"),
        interval="1d",
        auto_adjust=True,
        progress=False,
    )
    if d is None or d.empty:
        raise RuntimeError(f"No data downloaded for {ticker}")
    if isinstance(d.columns, pd.MultiIndex):
        d.columns = d.columns.get_level_values(0)
    d.index = pd.to_datetime(d.index).tz_localize(None)
    return d.sort_index()


def load_live(
    years,
    end_date,
    fast=12,
    slow=26,
    rsi_period=14,
    vol_ma=20,
    vol_factor=0.7,
    warmup_days=100,
):
    """Download fresh data from Yahoo Finance and rebuild every input (same rules as the notebooks)."""
    end = pd.Timestamp(end_date)
    start = end - pd.DateOffset(years=years)
    warmup_days = max(warmup_days, 2 * slow + 20)
    raw = {
        name: _download(TICKERS[name], start - pd.Timedelta(days=warmup_days), end)
        for name in BANKS + MACRO
    }
    close = pd.DataFrame({k: v["Close"] for k, v in raw.items()})
    win = close[(close.index > start) & (close.index <= end)]
    prices = win[BANKS].dropna()
    ardl = win[BANKS + MACRO].replace([np.inf, -np.inf], np.nan).dropna()
    if min(len(prices), len(ardl)) < 60 or (ardl <= 0).any().any():
        raise ValueError("Insufficient aligned positive price history for modelling")
    algo = {}
    for b in BANKS:
        df = raw[b][["Close", "Volume"]].dropna()
        df = df[df.index <= end]
        algo[b] = indicators(df, start, fast, slow, rsi_period, vol_ma, vol_factor)
    return {"prices": prices, "ardl": ardl, "algo": algo, "source": "live"}


# =============================================================================
# PORTFOLIO OPTIMISATION
# =============================================================================
def portfolio_inputs(prices):
    rets = prices.pct_change().dropna()
    mu = rets.mean().values * TRADING_DAYS
    S = rets.cov().values * TRADING_DAYS
    return rets, mu, S


def min_variance(S, mu=None, target=None):
    n = len(S)
    cons = [{"type": "eq", "fun": lambda w: w.sum() - 1}]
    w0 = np.full(n, 1 / n)
    if target is not None:
        cons.append({"type": "eq", "fun": lambda w: float(w @ mu - target)})
        lo, hi = np.argmin(mu), np.argmax(mu)
        if mu[hi] > mu[lo]:
            f = np.clip((target - mu[lo]) / (mu[hi] - mu[lo]), 0, 1)
            w0 = np.zeros(n)
            w0[lo], w0[hi] = 1 - f, f
    res = minimize(
        lambda w: w @ S @ w,
        w0,
        jac=lambda w: 2 * S @ w,
        method="SLSQP",
        bounds=[(0, 1)] * n,
        constraints=cons,
        options={"ftol": 1e-14, "maxiter": 1000},
    )
    w = res.x
    if not res.success or abs(w.sum() - 1) > 1e-7 or w.min() < -1e-8:
        raise RuntimeError(res.message)
    return np.clip(w, 0, 1)


def max_sharpe(mu, S, rf):
    n = len(mu)
    res = minimize(
        lambda w: -(w @ mu - rf) / np.sqrt(w @ S @ w),
        np.full(n, 1 / n),
        method="SLSQP",
        bounds=[(0, 1)] * n,
        constraints=[{"type": "eq", "fun": lambda w: w.sum() - 1}],
        options={"ftol": 1e-14, "maxiter": 1000},
    )
    if not res.success:
        raise RuntimeError(res.message)
    return np.clip(res.x, 0, 1)


def perf(w, mu, S, rf):
    r = float(w @ mu)
    v = float(np.sqrt(w @ S @ w))
    return r, v, (r - rf) / v


def portfolio_analysis(prices, rf=0.065, custom_w=None):
    rets, mu, S = portfolio_inputs(prices)
    names = list(prices.columns)
    vol = np.sqrt(np.diag(S))
    wealth = (1 + rets).cumprod()
    dd = wealth / wealth.cummax() - 1
    asset = pd.DataFrame(
        {
            "Annualised return": mu,
            "Annualised risk": vol,
            "Sharpe ratio": (mu - rf) / vol,
            "Skewness": rets.skew().values,
            "Excess kurtosis": rets.kurt().values,
            "Max drawdown": dd.min().values,
        },
        index=names,
    )
    ports = {
        "Equal weight": np.full(len(names), 1 / len(names)),
        "Minimum variance": min_variance(S),
        "Maximum Sharpe": max_sharpe(mu, S, rf),
    }
    if custom_w is not None:
        ports["Your portfolio"] = np.asarray(custom_w, float) / np.sum(custom_w)
    rows = []
    for k, w in ports.items():
        r, v, s = perf(w, mu, S, rf)
        rows.append(
            {
                "Portfolio": k,
                "Annualised return": r,
                "Annualised risk": v,
                "Sharpe ratio": s,
                **{f"{LABEL[n]} (%)": wi * 100 for n, wi in zip(names, w)},
            }
        )
    table = pd.DataFrame(rows).set_index("Portfolio")
    mv_ret = perf(ports["Minimum variance"], mu, S, rf)[0]
    fr = []
    for t in np.linspace(mv_ret, mu.max() - 1e-6, 100):
        try:
            w = min_variance(S, mu, t)
            r, v, _ = perf(w, mu, S, rf)
            fr.append((v, r))
        except RuntimeError:
            continue
    frontier = pd.DataFrame(fr, columns=["Risk", "Return"])
    rng = np.random.default_rng(123)
    cw = rng.dirichlet(np.ones(len(names)), size=10000)
    cloud = pd.DataFrame(
        {"Risk": np.sqrt(np.einsum("ij,jk,ik->i", cw, S, cw)), "Return": cw @ mu}
    )
    cloud["Sharpe"] = (cloud.Return - rf) / cloud.Risk
    series = {n: rets[n] for n in names}
    for k, w in ports.items():
        series[k] = pd.Series(rets.values @ w, index=rets.index)
    ser = pd.DataFrame(series)
    cum = (1 + ser).cumprod() - 1
    draw = (1 + cum) / (1 + cum).cummax() - 1
    risk = {}
    for c in ser:
        x = ser[c].values
        q = np.percentile(x, 5)
        risk[c] = {
            "Daily VaR 95%": -q,
            "Daily ES 95%": -x[x <= q].mean(),
            "Annualised risk": x.std(ddof=1) * np.sqrt(TRADING_DAYS),
            "Max drawdown": draw[c].min(),
            "Total return": cum[c].iloc[-1],
        }
    return {
        "rets": rets,
        "asset": asset,
        "corr": rets.corr(),
        "table": table,
        "frontier": frontier,
        "cloud": cloud,
        "cum": cum,
        "draw": draw,
        "risk": pd.DataFrame(risk).T,
        "weights": ports,
    }


# =============================================================================
# ARDL
# =============================================================================
def ardl_analysis(data, max_lag=4):
    from statsmodels.stats.diagnostic import (
        acorr_ljungbox,
        breaks_cusumolsresid,
        het_arch,
    )
    from statsmodels.stats.stattools import durbin_watson, jarque_bera
    from statsmodels.tsa.ardl import UECM, ardl_select_order
    from statsmodels.tsa.stattools import adfuller
    import warnings

    warnings.filterwarnings("ignore")

    log_data = np.log(data)
    adf_rows = []
    for col in log_data.columns:
        for name, s in (
            (col, log_data[col]),
            (col + " (Delta)", log_data[col].diff().dropna()),
        ):
            r = adfuller(s, autolag="AIC")
            adf_rows.append(
                {
                    "Series": name,
                    "ADF Statistic": r[0],
                    "p-value": r[1],
                    "Stationary (5%)": "Yes" if r[1] < 0.05 else "No",
                    "Lags used": r[2],
                }
            )
    adf = pd.DataFrame(adf_rows)
    first_diff_ok = (
        adf.loc[adf.Series.str.endswith("(Delta)"), "Stationary (5%)"] == "Yes"
    ).all()
    X = log_data[MACRO]
    out = {
        "adf": adf,
        "models": [],
        "coefs": [],
        "bounds": [],
        "ecm": [],
        "longrun": [],
        "diag": [],
        "fitted": {},
        "log": log_data,
    }
    for bank in BANKS:
        y = log_data[bank]
        sel = ardl_select_order(
            endog=y,
            maxlag=max_lag,
            exog=X,
            maxorder=max_lag,
            ic="aic",
            trend="c",
            hold_back=max_lag,
        )
        model = sel.model
        res = model.fit()
        out["models"].append(
            {
                "Bank": bank,
                "ARDL order": str(model.ardl_order),
                "AIC": res.aic,
                "BIC": res.bic,
                "R-squared": res.rsquared,
                "Nobs": int(res.nobs),
            }
        )
        for v in res.params.index:
            out["coefs"].append(
                {
                    "Bank": bank,
                    "Variable": v,
                    "Coefficient": res.params[v],
                    "Std error": res.bse[v],
                    "t-statistic": res.tvalues[v],
                    "p-value": res.pvalues[v],
                    "Significant (5%)": "Yes" if res.pvalues[v] < 0.05 else "No",
                }
            )
        conclusion = "Not tested"
        try:
            if not first_diff_ok:
                raise ValueError("First-difference stationarity not established.")
            dl = model.dl_lags
            comp_order = {v: max(1, max(dl.get(v, [0]))) for v in MACRO}
            p = max(1, max(model.ar_lags or [0]))
            uecm = UECM(
                endog=y, lags=p, exog=X, order=comp_order, trend="c", hold_back=max_lag
            )
            ures = uecm.fit()
            bt = ures.bounds_test(case=3)
            f_stat = getattr(bt, "statistic", None)
            if f_stat is None:
                f_stat = bt.stat
            crit = getattr(bt, "critical_values", None)
            if crit is None:
                crit = bt.crit_vals
            lower, upper = crit.loc[95.0, "lower"], crit.loc[95.0, "upper"]
            conclusion = (
                "Evidence of cointegration"
                if f_stat > upper
                else (
                    "No evidence of cointegration" if f_stat < lower else "Inconclusive"
                )
            )
            out["bounds"].append(
                {
                    "Bank": bank,
                    "UECM order": str(uecm.ardl_order),
                    "F-statistic": f_stat,
                    "Lower bound (5%)": lower,
                    "Upper bound (5%)": upper,
                    "Conclusion": conclusion,
                }
            )
            ect = bank + ".L1"
            out["ecm"].append(
                {
                    "Bank": bank,
                    "Adjustment coefficient": ures.params.get(ect, np.nan),
                    "p-value": ures.pvalues.get(ect, np.nan),
                    "Bounds test conclusion": conclusion,
                    "Interpretable": (
                        "Yes"
                        if conclusion == "Evidence of cointegration"
                        else "No (cointegration not confirmed)"
                    ),
                }
            )
        except Exception as err:
            out["bounds"].append(
                {"Bank": bank, "Conclusion": f"Bounds test unavailable: {err}"}
            )
        ar_sum = sum(v for k, v in res.params.items() if k.startswith(bank + ".L"))
        denom = 1 - ar_sum
        for var in MACRO:
            terms = [v for k, v in res.params.items() if k.startswith(var + ".L")]
            lr = (
                (sum(terms) / denom if abs(denom) > 1e-10 else np.nan)
                if terms
                else np.nan
            )
            out["longrun"].append(
                {
                    "Bank": bank,
                    "Variable": var,
                    "Long-run coefficient": lr,
                    "Valid to interpret": (
                        "Yes"
                        if conclusion == "Evidence of cointegration"
                        else "No (cointegration not confirmed)"
                    ),
                }
            )
        resid = res.resid.dropna()
        lb = acorr_ljungbox(resid, lags=[10], return_df=True)
        jb = jarque_bera(resid)
        try:
            cusum_p = breaks_cusumolsresid(resid.values, ddof=len(res.params))[1]
        except Exception:
            cusum_p = np.nan
        out["diag"].append(
            {
                "Bank": bank,
                "Ljung-Box p-value": lb["lb_pvalue"].iloc[0],
                "ARCH LM p-value": het_arch(resid, nlags=5)[1],
                "Jarque-Bera p-value": jb[1],
                "Durbin-Watson": durbin_watson(resid),
                "CUSUM p-value": cusum_p,
                "RMSE": float(np.sqrt(np.mean(resid**2))),
            }
        )
        out["fitted"][bank] = res.fittedvalues
    for k in ["models", "coefs", "bounds", "ecm", "longrun", "diag"]:
        out[k] = pd.DataFrame(out[k])
    return out


# =============================================================================
# ALGORITHMIC TRADING
# =============================================================================
def indicators(df, start, fast=12, slow=26, rsi_period=14, vol_ma=20, vol_factor=0.7):
    d = df.copy()
    c = d["Close"]
    d["Fast_MA"] = c.rolling(fast).mean()
    d["Slow_MA"] = c.rolling(slow).mean()
    macd = c.ewm(span=12, adjust=False).mean() - c.ewm(span=26, adjust=False).mean()
    d["MACD"] = macd
    d["MACD_Signal"] = macd.ewm(span=9, adjust=False).mean()
    delta = c.diff()
    gain, loss = delta.clip(lower=0), -delta.clip(upper=0)
    ag = gain.ewm(com=rsi_period - 1, min_periods=rsi_period).mean()
    al = loss.ewm(com=rsi_period - 1, min_periods=rsi_period).mean()
    d["RSI"] = 100 - 100 / (1 + ag / al)
    d["Vol_MA_20"] = d["Volume"].rolling(vol_ma).mean()
    up = (d["Fast_MA"].shift(1) <= d["Slow_MA"].shift(1)) & (
        d["Fast_MA"] > d["Slow_MA"]
    )
    down = (d["Fast_MA"].shift(1) >= d["Slow_MA"].shift(1)) & (
        d["Fast_MA"] < d["Slow_MA"]
    )
    vol_ok = d["Volume"] > d["Vol_MA_20"] * vol_factor
    bull = (d["MACD"] > d["MACD_Signal"]) & (d["RSI"] < 70) & vol_ok
    bear = (d["MACD"] < d["MACD_Signal"]) & (d["RSI"] > 30) & vol_ok
    d["Signal"] = 0
    d.loc[up & bull, "Signal"] = 1
    d.loc[down & bear, "Signal"] = -1
    return d[d.index > start].copy()


def backtest(d, cost=0.0):
    d = d.copy()
    d["Position"] = (d["Signal"].replace(0, np.nan).ffill().fillna(0) == 1).astype(int)
    d["Pos_Lag"] = d["Position"].shift(1).fillna(0)
    d["Market_Return"] = d["Close"].pct_change().fillna(0)
    trades = d["Pos_Lag"].diff().abs().fillna(d["Pos_Lag"].abs())
    d["Strategy_Return"] = d["Pos_Lag"] * d["Market_Return"] - trades * cost
    d["BuyHold_Equity"] = (1 + d["Market_Return"]).cumprod()
    d["Strategy_Equity"] = (1 + d["Strategy_Return"]).cumprod()
    d["BL_Position"] = np.where(d["Fast_MA"] >= d["Slow_MA"], 1, -1)
    d["BL_Pos_Lag"] = d["BL_Position"].shift(1).fillna(0)
    bl_trades = d["BL_Pos_Lag"].diff().abs().fillna(0)
    d["Baseline_Return"] = d["BL_Pos_Lag"] * d["Market_Return"] - bl_trades * cost
    d["Baseline_Equity"] = (1 + d["Baseline_Return"]).cumprod()
    return d


def sharpe(r, rf):
    daily_rf = (1 + rf) ** (1 / TRADING_DAYS) - 1
    ex = r - daily_rf
    return (
        float(ex.mean() / ex.std() * np.sqrt(TRADING_DAYS)) if ex.std() > 0 else np.nan
    )


def max_dd(eq):
    return float((eq / eq.cummax() - 1).min())


def metrics(ret, eq, rf):
    return {
        "Total return (%)": (eq.iloc[-1] - 1) * 100,
        "Annualised return (%)": (eq.iloc[-1] ** (TRADING_DAYS / len(ret)) - 1) * 100,
        "Annualised volatility (%)": ret.std() * np.sqrt(TRADING_DAYS) * 100,
        "Sharpe ratio": sharpe(ret, rf),
        "Max drawdown (%)": max_dd(eq) * 100,
    }


def trade_log(d):
    pos = d["Pos_Lag"]
    grp = (pos != pos.shift()).cumsum()
    rows = []
    next_return = d["Strategy_Return"].shift(-1, fill_value=0)
    for _, seg in d[pos == 1].groupby(grp[pos == 1]):
        rows.append(
            {
                "Entry (first day held)": seg.index[0].date(),
                "Last day held": seg.index[-1].date(),
                "Holding days": len(seg),
                "Trade return (%)": (
                    (1 + seg["Strategy_Return"]).prod()
                    * (1 + next_return.loc[seg.index[-1]])
                    - 1
                )
                * 100,
                "Open at end": bool(seg.index[-1] == d.index[-1]),
            }
        )
    return pd.DataFrame(rows)


def algo_analysis(algo_frames, rf=0.065, cost=0.0):
    res = {}
    for b, frame in algo_frames.items():
        d = backtest(frame, cost)
        tl = trade_log(d)
        m = pd.DataFrame(
            {
                "Buy & Hold": metrics(d["Market_Return"], d["BuyHold_Equity"], rf),
                "A. Baseline SMA long/short": metrics(
                    d["Baseline_Return"], d["Baseline_Equity"], rf
                ),
                "B. Filtered long-only": metrics(
                    d["Strategy_Return"], d["Strategy_Equity"], rf
                ),
            }
        ).T
        summ = {
            "Buy signals": int((d["Signal"] == 1).sum()),
            "Sell signals": int((d["Signal"] == -1).sum()),
            "Trades taken": len(tl),
            "Win rate (%)": (
                float((tl["Trade return (%)"] > 0).mean() * 100) if len(tl) else np.nan
            ),
            "Time invested (%)": float(d["Pos_Lag"].mean() * 100),
        }
        res[b] = {"frame": d, "metrics": m, "trades": tl, "summary": summ}
    return res
