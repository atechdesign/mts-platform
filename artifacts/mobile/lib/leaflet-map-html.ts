import { Parcel } from "@/lib/gis-types";

const STATUS_STYLE: Record<
  string,
  { color: string; fillColor: string; fillOpacity: number; weight: number; dashArray?: string }
> = {
  approved: { color: "#22c55e", fillColor: "#22c55e", fillOpacity: 0.30, weight: 2.5 },
  in_progress: { color: "#f59e0b", fillColor: "#f59e0b", fillOpacity: 0.30, weight: 2.5 },
  alert: { color: "#ef4444", fillColor: "#ef4444", fillOpacity: 0.30, weight: 2.5 },
  vacant: { color: "#0035BD", fillColor: "#0035BD", fillOpacity: 0.06, weight: 2, dashArray: "5,4" },
};

const STATUS_LABEL: Record<string, string> = {
  approved: "ອະນຸມັດແລ້ວ",
  in_progress: "ລໍຖ້າອະນຸມັດ",
  alert: "ກໍ່ສ້າງຜິດກົດ",
  vacant: "ທີ່ດິນຈົດທະບຽນ",
};

export function generateLeafletHtml(parcels: Parcel[], isDark: boolean): string {
  const parcelsJson = JSON.stringify(
    parcels.map((p) => ({
      id: p.id,
      landTitleNo: p.landTitleNo,
      status: p.status,
      coords: p.coordinates.map((c) => [c.latitude, c.longitude]),
      centroid: [p.centroid.latitude, p.centroid.longitude],
    }))
  );

  const bgColor = isDark ? "#030912" : "#f3f4f6";
  const textColor = isDark ? "#f0f4ff" : "#1a1a2e";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
*{margin:0;padding:0;box-sizing:border-box;}
html,body,#map{width:100%;height:100%;background:${bgColor};}
.leaflet-control-attribution{font-size:9px;opacity:0.5;}
.leaflet-control-zoom{border-radius:10px!important;border:none!important;box-shadow:0 2px 8px rgba(0,0,0,0.25)!important;}
.leaflet-control-zoom a{color:#0035BD!important;font-weight:700;}
.parcel-label{
  background:rgba(0,0,0,0.62);
  color:#fff;
  border:1.5px solid rgba(255,255,255,0.3);
  border-radius:6px;
  font-size:9px;
  font-weight:700;
  padding:2px 6px;
  white-space:nowrap;
  pointer-events:none;
  letter-spacing:0.2px;
}
.hint-box{
  position:absolute;
  bottom:80px;left:50%;transform:translateX(-50%);
  background:rgba(0,0,0,0.62);
  color:#fff;
  border-radius:20px;
  font-size:12px;
  padding:7px 16px;
  z-index:1000;
  display:flex;align-items:center;gap:7px;
  pointer-events:none;
  white-space:nowrap;
  backdrop-filter:blur(6px);
  transition:opacity 0.3s;
}
.legend{
  background:rgba(10,16,34,0.88);
  color:#fff;
  border-radius:12px;
  padding:10px 14px;
  font-size:11px;
  backdrop-filter:blur(8px);
  border:1px solid rgba(255,255,255,0.12);
  line-height:1.7;
  min-width:160px;
}
.legend-row{display:flex;align-items:center;gap:8px;margin:3px 0;}
.legend-swatch{width:20px;height:10px;border-radius:3px;border:2px solid;}
</style>
</head>
<body>
<div id="map"></div>
<div class="hint-box" id="hintBox">
  🔍 ຊູມເຂົ້ານຳໃຊ້ເພື່ອດູຕອນດິນ
</div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var PARCELS = ${parcelsJson};

var STYLES = ${JSON.stringify(STATUS_STYLE)};
var LABELS = ${JSON.stringify(STATUS_LABEL)};
var SELECTED_ID = null;
var labelMarkers = [];
var polygonLayers = {};
var SHOW_THRESHOLD = 15;

var map = L.map('map', {
  center: [17.966, 102.622],
  zoom: 14,
  zoomControl: true,
  attributionControl: true
});

// Esri World Imagery — satellite, no API key
L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  {
    attribution: 'Tiles © Esri',
    maxZoom: 21,
    minZoom: 2
  }
).addTo(map);

// Roads overlay for context
L.tileLayer(
  'https://stamen-tiles.a.ssl.fastly.net/toner-lines/{z}/{x}/{y}.png',
  { attribution: '', maxZoom: 21, opacity: 0.25 }
).addTo(map);

function sendMsg(data) {
  var msg = JSON.stringify(data);
  try {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(msg);
    } else {
      window.parent.postMessage(msg, '*');
    }
  } catch(e){}
}

function getStyle(status, isSelected) {
  var s = STYLES[status] || STYLES.vacant;
  return {
    color: isSelected ? '#4f46e5' : s.color,
    fillColor: s.fillColor,
    fillOpacity: isSelected ? Math.min(s.fillOpacity + 0.15, 0.55) : s.fillOpacity,
    weight: isSelected ? 4 : s.weight,
    dashArray: s.dashArray || null,
    opacity: 1
  };
}

function clearLabels() {
  labelMarkers.forEach(function(m){ map.removeLayer(m); });
  labelMarkers = [];
}

function addLabels() {
  PARCELS.forEach(function(p){
    var icon = L.divIcon({
      className: '',
      html: '<div class="parcel-label">' + p.landTitleNo.replace('ນສ.3 ເລກທີ ', 'ນສ.3 ') + '</div>',
      iconAnchor: [0,0]
    });
    var m = L.marker(p.centroid, { icon: icon, interactive: false });
    m.addTo(map);
    labelMarkers.push(m);
  });
}

function buildLayers() {
  PARCELS.forEach(function(p){
    var poly = L.polygon(p.coords, getStyle(p.status, false));
    poly.on('click', function(e) {
      L.DomEvent.stopPropagation(e);
      selectParcel(p.id);
    });
    poly.addTo(map);
    polygonLayers[p.id] = poly;
  });
}

function selectParcel(id) {
  // Reset previous
  if (SELECTED_ID && polygonLayers[SELECTED_ID]) {
    var prev = SELECTED_ID;
    polygonLayers[prev].setStyle(getStyle(
      PARCELS.find(function(p){return p.id===prev;}).status, false
    ));
  }
  SELECTED_ID = id;
  if (polygonLayers[id]) {
    polygonLayers[id].setStyle(getStyle(
      PARCELS.find(function(p){return p.id===id;}).status, true
    ));
    polygonLayers[id].bringToFront();
  }
  sendMsg({ type: 'parcelSelected', id: id });
}

// Map click deselect
map.on('click', function(){
  if (SELECTED_ID) {
    var prev = SELECTED_ID;
    polygonLayers[prev].setStyle(getStyle(
      PARCELS.find(function(p){return p.id===prev;}).status, false
    ));
    SELECTED_ID = null;
    sendMsg({ type: 'parcelDeselected' });
  }
});

var hintBox = document.getElementById('hintBox');
var parcelsVisible = false;

function showParcels() {
  if (parcelsVisible) return;
  parcelsVisible = true;
  Object.values(polygonLayers).forEach(function(l){ l.addTo(map); });
  addLabels();
  hintBox.style.opacity = '0';
}

function hideParcels() {
  if (!parcelsVisible) return;
  parcelsVisible = false;
  Object.values(polygonLayers).forEach(function(l){ map.removeLayer(l); });
  clearLabels();
  hintBox.style.opacity = '1';
}

// Build polygon objects (not added to map yet)
PARCELS.forEach(function(p){
  var poly = L.polygon(p.coords, getStyle(p.status, false));
  poly.on('click', function(e){
    L.DomEvent.stopPropagation(e);
    selectParcel(p.id);
  });
  polygonLayers[p.id] = poly;
});

map.on('zoomend', function(){
  var z = map.getZoom();
  sendMsg({ type: 'zoom', zoom: z });
  if (z >= SHOW_THRESHOLD) {
    showParcels();
  } else {
    hideParcels();
  }
});

// Legend
var legend = L.control({ position: 'bottomleft' });
legend.onAdd = function() {
  var div = L.DomUtil.create('div', 'legend');
  div.innerHTML = [
    '<div style="font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;margin-bottom:6px;color:rgba(255,255,255,0.6)">ຄຳອະທິບາຍ</div>',
    '<div class="legend-row"><div class="legend-swatch" style="background:rgba(34,197,94,0.3);border-color:#22c55e;"></div><span>ອະນຸມັດແລ້ວ</span></div>',
    '<div class="legend-row"><div class="legend-swatch" style="background:rgba(245,158,11,0.3);border-color:#f59e0b;"></div><span>ລໍຖ້າອະນຸມັດ</span></div>',
    '<div class="legend-row"><div class="legend-swatch" style="background:rgba(239,68,68,0.3);border-color:#ef4444;"></div><span>ກໍ່ສ້າງຜິດກົດ</span></div>',
    '<div class="legend-row"><div class="legend-swatch" style="background:rgba(0,53,189,0.06);border-color:#0035BD;"></div><span>ທີ່ດິນຈົດທະບຽນ</span></div>',
  ].join('');
  L.DomEvent.disableClickPropagation(div);
  return div;
};
legend.addTo(map);

// Initial check
if (map.getZoom() >= SHOW_THRESHOLD) {
  showParcels();
}

// Listen for messages from parent (e.g. GPS location, select by id)
window.addEventListener('message', function(e) {
  try {
    var data = JSON.parse(e.data);
    if (data.type === 'zoomTo') {
      map.flyTo([data.lat, data.lng], 17, { animate: true, duration: 1.2 });
    } else if (data.type === 'selectParcel') {
      selectParcel(data.id);
    }
  } catch(e){}
});
</script>
</body>
</html>`;
}
