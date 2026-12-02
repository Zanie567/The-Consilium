"""WCAG 2.1 contrast ratios for the colour pairs named in REPORT.md. Usage: python3 contrast.py"""
def lum(h):
    h = h.lstrip('#'); r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
def blend(fg, a, bg):
    fg = fg.lstrip('#'); bg = bg.lstrip('#')
    return '#' + ''.join(f"{round(int(fg[i:i + 2], 16) * a + int(bg[i:i + 2], 16) * (1 - a)):02x}" for i in (0, 2, 4))
def cr(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
P, N, G, D, W = '#faf8f3', '#1a2744', '#c9a227', '#0d1526', '#ffffff'
print("WCAG 2.1 contrast ratios (AA: 4.5 for text, 3.0 for large text and UI/focus indicators)\n\nBEFORE")
for n, a, b in [('gold text on paper (text-gold, prose links)', G, P), ('gold/50 on paper', blend(G, .5, P), P),
                ('--fg-faint light (navy @ .50)', blend(N, .5, P), P), ('--fg-faint dark (white @ .35)', blend(W, .35, D), D),
                ('eyebrow gold/60 on navy', blend(G, .6, N), N), ('footer cream/35 on navy', blend(P, .35, N), N),
                ('footer cream/30 on navy', blend(P, .3, N), N), ('footer cream/20 on navy', blend(P, .2, N), N),
                ('footer cream/15 on navy', blend(P, .15, N), N), ('gold focus ring on paper', G, P),
                ('ticker green #22c55e on #f5f0e8', '#22c55e', '#f5f0e8'), ('ticker red #ef4444 on #f5f0e8', '#ef4444', '#f5f0e8'),
                ('dark --ticker-neg #b84444', '#b84444', D)]:
    print(f"  {cr(a, b):5.2f}  {n}")
print("\nAFTER (tokens in src/app/globals.css)")
for n, a, b in [('--fg navy on paper', N, P), ('--fg dark (white @ .87)', blend(W, .87, D), D),
                ('--fg-muted light (navy @ .75)', blend(N, .75, P), P), ('--fg-muted dark (white @ .68)', blend(W, .68, D), D),
                ('--fg-faint light (navy @ .65)', blend(N, .65, P), P), ('--fg-faint dark (white @ .55)', blend(W, .55, D), D),
                ('--accent-ink light #7d6110', '#7d6110', P), ('--accent-ink dark #d4b04a', '#d4b04a', D),
                ('gold on navy (wordmark)', G, N), ('cream/80 on navy (nav, footer links)', blend(P, .8, N), N),
                ('cream/70 on navy (footer headings, copyright)', blend(P, .7, N), N),
                ('--focus light: navy ring on paper', N, P), ('--focus on navy: gold ring', G, N),
                ('--ticker-pos #145a32 on paper', '#145a32', P), ('--ticker-neg #7b1515 on paper', '#7b1515', P),
                ('--ticker-pos dark #4a9e68', '#4a9e68', D), ('--ticker-neg dark #e06c6c', '#e06c6c', D),
                ('--error light #9b1c1c', '#9b1c1c', P), ('--error dark #f19999', '#f19999', D)]:
    print(f"  {cr(a, b):5.2f}  {n}")
