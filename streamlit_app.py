"""Teacher-facing entry point for private deployment from GitHub."""

from pathlib import Path

import streamlit as st

st.set_page_config(
    page_title="BankLab | Financial Analytics",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="collapsed",
)
st.html("""<style>
.stMainBlockContainer, .block-container {padding:0!important;max-width:none!important}
[data-testid="stHeader"] {height:0;background:transparent}
[data-testid="stToolbar"] {top:auto!important;bottom:0!important;right:0!important}
[data-testid="stIframe"] iframe, iframe {height:100dvh!important;border:none!important;display:block}
[data-testid="stIframe"] {height:100dvh!important}
</style>""")

st.html("""
<div style="position:fixed;left:12px;bottom:10px;z-index:999999;
  background:rgba(255,255,255,.94);border:1px solid #d5d8dc;border-radius:10px;
  padding:7px 12px;font:12px/1.4 system-ui,Segoe UI,Arial,sans-serif;color:#191919;
  box-shadow:0 1px 4px rgba(0,0,0,.12);pointer-events:none">
  <b>BankLab – Group 9</b><br>
  Built by Maliha Aggarwal, Mansi Trivedi, Shubhi Dave &amp; Aditi Jain<br>
  Mentor: Dr. Neha Chhabra Roy
</div>
""")

st.iframe(
    Path(__file__).with_name("index.html"),
    height=920,
    alt="BankLab interactive dashboard",
)
