import os

hubs_code = """
// ── Famous Wholesale Markets & Cold Storage Hubs ──────────────────────────
const FAMOUS_MARKETS_COLD_HUBS = [
  {
    id: 'koyambedu',
    name: 'Koyambedu Wholesale Market Complex',
    city: 'Chennai',
    lat: 13.0694,
    lng: 80.1948,
    type: 'Mega Perishable Market & Cold Hub',
    capacity: '100,000 MT / Day',
    tempRange: '0°C to 4°C Multi-Chamber',
    icon: '🏢'
  },
  {
    id: 'yeshwanthpur',
    name: 'Yeshwanthpur APMC Yard & Cold Chain Hub',
    city: 'Bangalore',
    lat: 13.0238,
    lng: 77.5529,
    type: 'State Central Agro & Cold Depot',
    capacity: '45,000 MT Storage',
    tempRange: '2°C to 8°C Reefer Staging',
    icon: '🏬'
  },
  {
    id: 'mattuthavani',
    name: 'Mattuthavani Central Wholesale Market',
    city: 'Madurai',
    lat: 9.9392,
    lng: 78.1565,
    type: 'South Regional Agro Distribution Hub',
    capacity: '25,000 MT Cold Buffer',
    tempRange: '4°C to 6°C Pre-Cooling',
    icon: '🏪'
  },
  {
    id: 'azadpur',
    name: 'Azadpur Mandi Cold Chain Terminal',
    city: 'Delhi',
    lat: 28.7156,
    lng: 77.1772,
    type: "Asia's Largest Wholesale Produce Terminal",
    capacity: '120,000 MT Central Reefer',
    tempRange: '-2°C to 4°C Multi-Chamber',
    icon: '🏛️'
  },
  {
    id: 'vashi',
    name: 'Vashi APMC Market & Cold Logistics Terminal',
    city: 'Navi Mumbai',
    lat: 19.0768,
    lng: 73.0039,
    type: 'Port & Metro Cold Chain Logistics Gateway',
    capacity: '80,000 MT CA / Cold Store',
    tempRange: '0°C to 4°C Controlled Atmosphere',
    icon: '🚢'
  },
  {
    id: 'bowenpally',
    name: 'Bowenpally Agri Market (Solar Cold Store)',
    city: 'Hyderabad',
    lat: 17.4729,
    lng: 78.4862,
    type: 'State-of-the-Art Eco Cold Chain Terminal',
    capacity: '30,000 MT Solar-Assisted Cold',
    tempRange: '2°C to 6°C Fresh Produce',
    icon: '⚡'
  },
  {
    id: 'gultekdi',
    name: 'Gultekdi Market Yard & Reefer Terminal',
    city: 'Pune',
    lat: 18.4908,
    lng: 73.8686,
    type: 'Western Maharashtra Agro-Terminal',
    capacity: '35,000 MT Reefer Staging',
    tempRange: '0°C to 5°C Pre-Cooling',
    icon: '🍇'
  }
];

const createHubDivIcon = (emoji) => L.divIcon({
  className: 'custom-hub-pin',
  html: `<div style="background: #0f172a; color: white; border: 2px solid #38bdf8; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.4); transform: translate(-50%, -50%); cursor: pointer;">${emoji}</div>`,
  iconSize: [0, 0]
});
"""

# ── 1. Update Dashboard.jsx ──────────────────────────────────────────────────
dash_path = r'K:\downloads\logiq\logiq\frontend\src\pages\Dashboard.jsx'
with open(dash_path, 'r', encoding='utf-8') as f:
    text = f.read()

# Add hubs code if not present
if 'FAMOUS_MARKETS_COLD_HUBS' not in text:
    text = text.replace('export default function Dashboard() {', hubs_code + '\nexport default function Dashboard() {')

# Add showHubs state
if 'const [showHubs, setShowHubs]' not in text:
    text = text.replace(
        'const [mapStyle, setMapStyle] = useState("streets");',
        'const [mapStyle, setMapStyle] = useState("streets");\n  const [showHubs, setShowHubs] = useState(true);'
    )

# Add Hub toggle button in header
old_ctrls = '''            {/* Esri Map Style Switcher */}
            <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '20px', border: '1px solid #cbd5e1' }}>'''

new_ctrls = '''            {/* Famous Hubs Toggle */}
            <button
              type="button"
              onClick={() => setShowHubs(v => !v)}
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '16px',
                padding: '4px 12px',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: showHubs ? '#0284c7' : '#f1f5f9',
                color: showHubs ? 'white' : '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                transition: 'all 0.2s ease'
              }}
            >
              🏢 Cold Hubs {showHubs ? '✓' : ''}
            </button>

            {/* Esri Map Style Switcher */}
            <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '20px', border: '1px solid #cbd5e1' }}>'''

text = text.replace(old_ctrls, new_ctrls)

# Add Markers for the Famous Markets on the MapContainer
hubs_markers = """
            {/* Famous Wholesale Markets & Cold Hubs Markers */}
            {showHubs && FAMOUS_MARKETS_COLD_HUBS.map(hub => (
              <Marker key={hub.id} position={[hub.lat, hub.lng]} icon={createHubDivIcon(hub.icon)}>
                <Popup>
                  <div style={{ minWidth: '200px', fontFamily: 'sans-serif' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '1.2rem' }}>{hub.icon}</span>
                      <strong style={{ fontSize: '0.92rem', color: '#0f172a' }}>{hub.name}</strong>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#0284c7', fontWeight: 700, marginBottom: '8px' }}>
                      {hub.type} · {hub.city}
                    </div>
                    <div style={{ background: '#f1f5f9', padding: '8px', borderRadius: '8px', fontSize: '0.72rem', color: '#334155', lineHeight: '1.4' }}>
                      📦 <strong>Capacity:</strong> {hub.capacity}<br/>
                      ❄️ <strong>Chambers:</strong> {hub.tempRange}<br/>
                      🔒 <strong>Status:</strong> Certified CryoSync Depot
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
"""

if '{/* Famous Wholesale Markets' not in text:
    text = text.replace('</React.Fragment>\n            ))}', '</React.Fragment>\n            ))}\n' + hubs_markers)

with open(dash_path, 'w', encoding='utf-8') as f:
    f.write(text)
print("Dashboard.jsx updated with Famous Markets and Cold Hubs")

# ── 2. Update ConsumerSearch.jsx ─────────────────────────────────────────────
search_path = r'K:\downloads\logiq\logiq\frontend\src\pages\ConsumerSearch.jsx'
with open(search_path, 'r', encoding='utf-8') as f:
    stext = f.read()

if 'FAMOUS_MARKETS_COLD_HUBS' not in stext:
    stext = stext.replace('export default function ConsumerSearch() {', hubs_code + '\nexport default function ConsumerSearch() {')

if '{/* Famous Wholesale Markets' not in stext:
    stext = stext.replace('</React.Fragment>\n            ))}', '</React.Fragment>\n            ))}\n' + hubs_markers)

with open(search_path, 'w', encoding='utf-8') as f:
    f.write(stext)
print("ConsumerSearch.jsx updated with Famous Markets and Cold Hubs")

