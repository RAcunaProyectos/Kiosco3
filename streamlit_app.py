"""Sirve la app React compilada (dist/) dentro de Streamlit.

Para actualizarla: `npm run build`, luego commit y push de la carpeta dist/.
"""
import re
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components

DIST = Path(__file__).parent / "dist"

st.set_page_config(page_title="Kiosco - Punto de Venta", layout="wide")
st.markdown(
    """<style>
    header, footer, #MainMenu {visibility: hidden;}
    .block-container {padding: 0 !important; max-width: 100% !important;}
    </style>""",
    unsafe_allow_html=True,
)


@st.cache_data
def build_html() -> str:
    html = (DIST / "index.html").read_text(encoding="utf-8")

    def inline_css(m):
        css = (DIST / m.group(1).lstrip("/")).read_text(encoding="utf-8")
        return f"<style>{css}</style>"

    def inline_js(m):
        js = (DIST / m.group(1).lstrip("/")).read_text(encoding="utf-8")
        js = js.replace("</script", "<\\/script")
        return f'<script type="module">{js}</script>'

    html = re.sub(r'<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>', inline_css, html)
    html = re.sub(r'<script type="module"[^>]*src="([^"]+)"[^>]*></script>', inline_js, html)
    html = re.sub(r'<link rel="icon"[^>]*>', "", html)
    return html


components.html(build_html(), height=900, scrolling=True)
