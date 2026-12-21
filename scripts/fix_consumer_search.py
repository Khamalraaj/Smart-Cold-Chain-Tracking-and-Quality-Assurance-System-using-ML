search_path = r'K:\downloads\logiq\logiq\frontend\src\pages\ConsumerSearch.jsx'
with open(search_path, 'r', encoding='utf-8') as f:
    text = f.read()

target = 'const [currentTime, setCurrentTime] = useState(Date.now());'
replacement = 'const [currentTime, setCurrentTime] = useState(Date.now());\n  const [showHubs, setShowHubs] = useState(true);'

if target in text and 'const [showHubs, setShowHubs]' not in text:
    text = text.replace(target, replacement, 1)

old_badge = """          <div style={{ position: 'absolute', top: '16px', left: '16px', zIndex: 1000, background: 'rgba(255,255,255,0.9)', padding: '8px 16px', borderRadius: '30px', fontSize: '0.7rem', fontWeight: '800', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', display: 'inline-block', animation: 'pulse 2s infinite' }}></span>
            LIVE FLEET MONITOR
          </div>"""

new_badge = """          <div style={{ position: 'absolute', top: '16px', left: '16px', zIndex: 1000, display: 'flex', gap: '8px' }}>
            <div style={{ background: 'rgba(255,255,255,0.9)', padding: '8px 16px', borderRadius: '30px', fontSize: '0.7rem', fontWeight: '800', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', display: 'inline-block', animation: 'pulse 2s infinite' }}></span>
              LIVE FLEET MONITOR
            </div>
            <button
              type="button"
              onClick={() => setShowHubs(v => !v)}
              style={{
                border: 'none',
                background: showHubs ? '#0284c7' : 'rgba(255,255,255,0.9)',
                color: showHubs ? 'white' : '#475569',
                padding: '8px 14px',
                borderRadius: '30px',
                fontSize: '0.7rem',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                transition: 'all 0.2s ease'
              }}
            >
              🏢 Cold Hubs {showHubs ? '✓' : ''}
            </button>
          </div>"""

text = text.replace(old_badge, new_badge)

with open(search_path, 'w', encoding='utf-8') as f:
    f.write(text)
print("ConsumerSearch.jsx showHubs fixed successfully")

