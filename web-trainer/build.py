"""Join the page into one offline HTML file: python3 build.py OUT.html"""
import re, sys, pathlib
root = pathlib.Path(__file__).parent
html = (root / 'index.html').read_text()
html = re.sub(r'<script src="([\w.]+)"></script>', lambda m: '<script>\n' + (root / m[1]).read_text() + '</script>', html)
pathlib.Path(sys.argv[1]).write_text(html)
