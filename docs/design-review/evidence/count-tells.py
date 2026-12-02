"""Count AI-template tells in a Consilium checkout. Usage: python3 -I tells.py <repo> [--files]"""
import os, re, sys, json
from collections import Counter

root = sys.argv[1]
PORTAL = re.compile(r'src/app/(editorial|admin|api|testing-dynamic)/|src/components/(admin|editorial|editor)/|src/components/layout/(EditorialSidebar|EditorialSidebarWrapper|PortalShell|TestingControls)')
TELLS = {
    'uppercase': r'\buppercase\b',
    'tracking-widest': r'tracking-widest',
    'tracking-[n em] / tracking-wider': r'tracking-\[[-0-9.]+em\]|tracking-wider',
    'lucide-react imports': r"from 'lucide-react'",
    'arrow glyphs → ← ↗': r'→|←|↗',
    'Arrow*/Chevron* icons': r'<(Arrow|Chevron)[A-Za-z]*',
    'gradients': r'bg-gradient-|linear-gradient|radial-gradient',
    'dot-grid texture': r'radial-gradient\(circle at 1px',
    'backdrop-blur': r'backdrop-blur',
    'shadow-xl/2xl/card shadows': r'shadow-(xl|2xl)|--shadow-card|shadow-\[0',
    'rounded-full': r'rounded-full',
    'AnimateIn/Stagger*': r'<(AnimateIn|StaggerItem|StaggerContainer)\b',
    'framer-motion': r"from 'framer-motion'",
    'hover lift/zoom (card-hover, btn-lift, img-zoom, hover:-translate, scale)': r'card-hover|btn-lift|img-zoom|hover:-translate|group-hover:translate|hover:scale|group-hover:scale',
    'text-gold': r'text-gold',
    'bg-gold': r'bg-gold',
    'border-gold': r'border-gold',
    'micro labels text-[0.5-0.7rem]/10-11px': r'text-\[(0\.[5-7][0-9]*)rem\]|text-\[1[01]px\]',
    '"TC" image placeholder': r'>\s*TC\s*<',
    'inline serif style': r"fontFamily: 'var\(--font-serif\)'",
    'min-h-screen': r'min-h-screen',
}
def files():
    for d, _, fs in os.walk(os.path.join(root, 'src')):
        for f in fs:
            if f.endswith(('.tsx', '.ts', '.css')):
                p = os.path.join(d, f)
                yield os.path.relpath(p, root)

res = {'public': {}, 'portal': {}}
per_file = {k: Counter() for k in TELLS}
for rel in files():
    scope = 'portal' if PORTAL.search(rel) else 'public'
    txt = open(os.path.join(root, rel), encoding='utf-8').read()
    for name, pat in TELLS.items():
        n = len(re.findall(pat, txt))
        if n:
            r = res[scope].setdefault(name, [0, 0]); r[0] += 1; r[1] += n
            if scope == 'public': per_file[name][rel] += n
print(f"{'tell':70} {'public files':>12} {'public uses':>11} {'portal files':>12} {'portal uses':>11}")
for name in TELLS:
    a = res['public'].get(name, [0, 0]); b = res['portal'].get(name, [0, 0])
    print(f"{name:70} {a[0]:>12} {a[1]:>11} {b[0]:>12} {b[1]:>11}")
if '--files' in sys.argv:
    for name in ['uppercase', 'lucide-react imports', 'AnimateIn/Stagger*', 'text-gold', 'arrow glyphs → ← ↗', 'gradients']:
        print(f"\nTop public files for {name}:")
        for f, n in per_file[name].most_common(12):
            print(f"  {n:4} {f}")
