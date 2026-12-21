import os

aesthetic_store_icon_code = """
// ── Aesthetic Store & Cold Terminal Pin (Unified Vector Icon) ─────────────
const storePinSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2"/></svg>`;

const storeHubIcon = L.divIcon({
  className: 'aesthetic-store-pin',
  html: `<div style="position: relative; transform: translate(-50%, -100%); cursor: pointer; filter: drop-shadow(0 6px 12px rgba(15,23,42,0.35)); transition: transform 0.2s ease;">
    <div style="width: 36px; height: 36px; background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); border-radius: 12px 12px 12px 2px; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; border: 2px solid #ffffff; box-shadow: 0 0 0 2px rgba(2,132,199,0.35);">
      <div style="transform: rotate(45deg); display: flex; align-items: center; justify-content: center;">
        ${storePinSvg}
      </div>
    </div>
    <span style="position: absolute; top: -2px; right: -2px; width: 8px; height: 8px; background: #38bdf8; border-radius: 50%; box-shadow: 0 0 6px #38bdf8; border: 1.5px solid white;"></span>
  </div>`,
  iconSize: [0, 0]
});
"""

aesthetic_popup_code = """              <Marker key={hub.id} position={[hub.lat, hub.lng]} icon={storeHubIcon}>
                <Popup>
                  <div style={{ minWidth: '220px', fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '0.66rem', fontWeight: 800, background: '#e0f2fe', color: '#0284c7', padding: '3px 8px', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        ❄️ Cold Store & Terminal
                      </span>
                      <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700 }}>{hub.city}</span>
                    </div>
                    <h4 style={{ margin: '0 0 3px 0', fontSize: '0.94rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>
                      {hub.name}
                    </h4>
                    <p style={{ margin: '0 0 8px 0', fontSize: '0.74rem', color: '#64748b' }}>
                      {hub.type}
                    </p>
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px', fontSize: '0.72rem', color: '#334155', lineHeight: 1.45 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                        <span style={{ color: '#64748b' }}>Capacity:</span>
                        <strong style={{ color: '#0f172a' }}>{hub.capacity}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                        <span style={{ color: '#64748b' }}>Chambers:</span>
                        <strong style={{ color: '#0284c7' }}>{hub.tempRange}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Audit:</span>
                        <strong style={{ color: '#10b981' }}>✓ Verified Depot</strong>
                      </div>
                    </div>
                  </div>
                </Popup>
              </Marker>"""

# ── Update Dashboard.jsx ─────────────────────────────────────────────────────
dash_path = r'K:\downloads\logiq\logiq\frontend\src\pages\Dashboard.jsx'
with open(dash_path, 'r', encoding='utf-8') as f:
    text = f.read()

# Replace createHubDivIcon declaration with storeHubIcon
old_icon_decl = """const createHubDivIcon = (emoji) => L.divIcon({
  className: 'custom-hub-pin',
  html: `<div style="background: #0f172a; color: white; border: 2px solid #38bdf8; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.4); transform: translate(-50%, -50%); cursor: pointer;">${emoji}</div>`,
  iconSize: [0, 0]
});"""

if old_icon_decl in text:
    text = text.replace(old_icon_decl, aesthetic_store_icon_code)

# Replace Marker block
old_marker_pattern = """              <Marker key={hub.id} position={[hub.lat, hub.lng]} icon={createHubDivIcon(hub.icon)}>"""

if old_marker_pattern in text:
    # find start and end of this Marker block
    idx_start = text.find(old_marker_pattern)
    idx_end = text.find('</Marker>', idx_start) + len('</Marker>')
    text = text[:idx_start] + aesthetic_popup_code + text[idx_end:]

with open(dash_path, 'w', encoding='utf-8') as f:
    f.write(text)
print("Dashboard.jsx updated with aesthetic store pin")

# ── Update ConsumerSearch.jsx ────────────────────────────────────────────────
search_path = r'K:\downloads\logiq\logiq\frontend\src\pages\ConsumerSearch.jsx'
with open(search_path, 'r', encoding='utf-8') as f:
    stext = f.read()

if old_icon_decl in stext:
    stext = stext.replace(old_icon_decl, aesthetic_store_icon_code)

if old_marker_pattern in stext:
    idx_start = stext.find(old_marker_pattern)
    idx_end = stext.find('</Marker>', idx_start) + len('</Marker>')
    stext = stext[:idx_start] + aesthetic_popup_code + stext[idx_end:]

with open(search_path, 'w', encoding='utf-8') as f:
    f.write(stext)
print("ConsumerSearch.jsx updated with aesthetic store pin")

