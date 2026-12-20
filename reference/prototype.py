"""Reference prototype for the 12 sign drawings (circular orbits, mean longitudes).

This is the visual spec, NOT production maths. Production uses astronomy-engine
(real elliptical positions). Run: python3 prototype.py 1992-06-14  -> out/*.png
"""
import math, sys, datetime, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection

# mean longitude at J2000 (deg), sidereal period (days), semi-major axis (AU)
P = {
    "mercury": (252.25084, 87.9691, 0.387),
    "venus":   (181.97973, 224.701, 0.723),
    "earth":   (100.46435, 365.256, 1.0),
    "mars":    (355.45332, 686.980, 1.524),
    "jupiter": (34.40438, 4332.59, 5.203),
    "saturn":  (49.94432, 10759.22, 9.537),
}

# sign -> (body, mode, cycle_years, step_days)
SIGNS = {
    "aries":       ("mars",    "day",   15.0, 6),
    "taurus":      ("venus",   "night",  8.0, 2),
    "gemini":      ("mercury", "day",    6.3, 1.5),
    "cancer":      ("moon",    "sunmoon_moon_outer", 1.0, 1),
    "leo":         ("sun",     "sunmoon_sun_outer",  1.0, 1),
    "virgo":       ("mercury", "night",  6.3, 1),
    "libra":       ("venus",   "day",    8.0, 4),
    "scorpio":     ("mars",    "night", 15.0, 3),
    "sagittarius": ("jupiter", "day",   12.0, 8),
    "capricorn":   ("saturn",  "night", 29.5, 6),
    "aquarius":    ("saturn",  "day",   29.5, 12),
    "pisces":      ("jupiter", "night", 12.0, 4),
}

def helio(name, d):
    L0, per, a = P[name]
    t = math.radians(L0 + 360.0 * d / per)
    return a * math.cos(t), a * math.sin(t)

def j2000_days(date):
    return (date - datetime.date(2000, 1, 1)).days - 0.5

def segments(sign, start, years):
    body, mode, _, step = SIGNS[sign]
    n = int(years * 365.256 / step)
    thin, bold = [], []
    if mode == "day":
        for i in range(n):
            d = start + i * step
            thin.append([helio("earth", d), helio(body, d)])
    elif mode == "night":
        pts, sun = [], []
        for i in range(n):
            d = start + i * step
            x, y = helio(body, d); ex, ey = helio("earth", d)
            pts.append((x - ex, y - ey))
            if i % max(1, int(6 / step)) == 0:
                sun.append([(-ex, -ey), (x - ex, y - ey)])
        thin = sun
        bold = [[pts[i], pts[i + 1]] for i in range(len(pts) - 1)]
    else:  # sun & moon on two stylised rings, real ecliptic longitudes
        rs, rm = (1.0, 0.62) if mode == "sunmoon_sun_outer" else (0.62, 1.0)
        for i in range(n):
            d = start + i * step
            ls = math.radians(280.460 + 0.9856474 * d)
            lm = math.radians(218.316 + 13.176396 * d)
            thin.append([(rs * math.cos(ls), rs * math.sin(ls)), (rm * math.cos(lm), rm * math.sin(lm))])
    return thin, bold

def render(sign, birth, out, since_birth=False, today=None):
    start = j2000_days(birth)
    years = SIGNS[sign][2]
    if since_birth:
        years = (j2000_days(today or datetime.date.today()) - start) / 365.256
    thin, bold = segments(sign, start, years)
    fig = plt.figure(figsize=(6, 6), dpi=150)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.add_collection(LineCollection(thin, colors="#4b3a78", linewidths=0.35, alpha=0.5 if bold else 0.55))
    if bold:
        ax.add_collection(LineCollection(bold, colors="#4b3a78", linewidths=0.9, alpha=0.9))
    first = thin[0]  # night mode: the Sun-to-planet chord on the birthday
    ax.add_collection(LineCollection([first], colors="#c9a24b", linewidths=1.6))  # "your line"
    allp = [p for s in thin + bold for p in s]
    r = max(math.hypot(*p) for p in allp) * 1.05
    ax.set_xlim(-r, r); ax.set_ylim(-r, r); ax.set_aspect("equal"); ax.axis("off")
    fig.savefig(out, facecolor="#faf8ff"); plt.close(fig)

if __name__ == "__main__":
    birth = datetime.date.fromisoformat(sys.argv[1] if len(sys.argv) > 1 else "1992-06-14")
    os.makedirs("out", exist_ok=True)
    for s in SIGNS:
        render(s, birth, f"out/{s}.png")
    print("wrote out/*.png")
