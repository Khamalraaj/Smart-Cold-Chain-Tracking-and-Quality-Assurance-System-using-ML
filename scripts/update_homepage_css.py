import sys

with open(r'K:\downloads\logiq\logiq\frontend\src\pages\HomePage.css', 'r', encoding='utf-8') as f:
    css = f.read()

lines = css.splitlines()

# Ensure first line is the new font import
new_import = "@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,700&family=Outfit:wght@300;400;500;600;700;800;900&family=Space+Mono:wght@400;700&display=swap');"

if '@import url' in lines[0]:
    lines[0] = new_import
else:
    lines.insert(0, new_import)

css = '\n'.join(lines)
css = css.replace("font-family: 'Inter', sans-serif;", "font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;")

typography_rules = """

/* ── GOOGLE FONTS INTEGRATION: Outfit · DM Sans · Bebas Neue · Space Mono ── */
.hp-hero-title,
.hp-section-heading h2,
.hp-problem-card h3,
.hp-process-card h3,
.hp-capability-card h3,
.hp-research-card h3,
.hp-mission-card h3,
.hp-cta-shell h2,
.hp-logo-word {
  font-family: 'Outfit', sans-serif;
  letter-spacing: -0.025em;
}

.hp-stat-card strong,
.hp-panel-value,
.hp-float-card strong,
.hp-problem-index,
.hp-process-step,
.hp-capability-index {
  font-family: 'Bebas Neue', 'Outfit', sans-serif;
  letter-spacing: 0.04em;
}

.hp-stat-card strong {
  font-size: clamp(2.8rem, 4.5vw, 4.2rem);
  line-height: 1;
}

.hp-panel-value {
  font-size: 2.2rem;
  line-height: 1.1;
}

.hp-kicker,
.hp-section-kicker,
.hp-tech-label,
.hp-research-tag,
.hp-mission-label,
.hp-panel-pill,
.hp-badges span,
.hp-float-card small,
.hp-panel-label,
.hp-footer-meta {
  font-family: 'Space Mono', monospace;
}
"""

if '/* ── GOOGLE FONTS INTEGRATION' not in css:
    css += typography_rules

with open(r'K:\downloads\logiq\logiq\frontend\src\pages\HomePage.css', 'w', encoding='utf-8') as f:
    f.write(css)

print('HomePage.css updated successfully!')

