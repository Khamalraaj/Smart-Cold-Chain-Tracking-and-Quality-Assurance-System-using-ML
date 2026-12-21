import os

# 1. Update Dashboard.jsx
dash_path = r'K:\downloads\logiq\logiq\frontend\src\pages\Dashboard.jsx'
with open(dash_path, 'r', encoding='utf-8') as f:
    text = f.read()

# Add mapStyle state
if 'const [mapStyle, setMapStyle]' not in text:
    text = text.replace(
        'const [currentTime, setCurrentTime] = useState(Date.now());',
        'const [currentTime, setCurrentTime] = useState(Date.now());\n  const [mapStyle, setMapStyle] = useState("streets");'
    )

old_header = """          <div style={{ display: 'flex', gap: '12px', fontSize: '0.85rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-green)' }}></span> Safe</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-amber)' }}></span> Warning</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-red)' }}></span> Critical</span>
          </div>"""

new_header = """          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {/* Esri Map Style Switcher */}
            <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '20px', border: '1px solid #cbd5e1' }}>
              <button
                type="button"
                onClick={() => setMapStyle('streets')}
                style={{
                  border: 'none',
                  borderRadius: '16px',
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mapStyle === 'streets' ? '#0284c7' : 'transparent',
                  color: mapStyle === 'streets' ? 'white' : '#475569',
                  transition: 'all 0.2s ease'
                }}
              >
                🛣️ Esri Streets
              </button>
              <button
                type="button"
                onClick={() => setMapStyle('satellite')}
                style={{
                  border: 'none',
                  borderRadius: '16px',
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mapStyle === 'satellite' ? '#0284c7' : 'transparent',
                  color: mapStyle === 'satellite' ? 'white' : '#475569',
                  transition: 'all 0.2s ease'
                }}
              >
                🛰️ Esri Satellite
              </button>
            </div>

            <div style={{ display: 'flex', gap: '12px', fontSize: '0.82rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-green)' }}></span> Safe</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-amber)' }}></span> Warning</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-red)' }}></span> Critical</span>
            </div>
          </div>"""

text = text.replace(old_header, new_header)

old_tile = """            <TileLayer 
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />"""

new_tile = """            {mapStyle === 'streets' ? (
              <TileLayer 
                key="esri-streets"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}" 
                attribution="Esri World Street Infrastructure"
              />
            ) : (
              <>
                <TileLayer 
                  key="esri-sat"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" 
                  attribution="Esri World Satellite Imagery"
                />
                <TileLayer 
                  key="esri-labels"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" 
                />
              </>
            )}"""

text = text.replace(old_tile, new_tile)

with open(dash_path, 'w', encoding='utf-8') as f:
    f.write(text)
print("Dashboard.jsx updated")

# 2. Update ConsumerSearch.jsx
search_path = r'K:\downloads\logiq\logiq\frontend\src\pages\ConsumerSearch.jsx'
with open(search_path, 'r', encoding='utf-8') as f:
    stext = f.read()

stext = stext.replace(
    'url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"',
    'url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"'
)
stext = stext.replace(
    "attribution='&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors'",
    'attribution="Esri World Street Infrastructure"'
)

with open(search_path, 'w', encoding='utf-8') as f:
    f.write(stext)
print("ConsumerSearch.jsx updated")

