import { useState, useMemo } from "react";
import { MapContainer, TileLayer, CircleMarker, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// ---- Datos mock — reemplazar por fetch a Supabase (tabla countries_cost_of_living) ----
const PAISES_MOCK = [
  { pais: "España", ciudad: "Madrid", lat: 40.4, lon: -3.7,
    clima: "18°C prom.", costo_vida: 42, alimentos: 45, vivienda: 38, transporte: 40 },
  { pais: "Italia", ciudad: "Roma", lat: 41.9, lon: 12.5,
    clima: "17°C prom.", costo_vida: 52, alimentos: 50, vivienda: 46, transporte: 44 },
  { pais: "Alemania", ciudad: "Berlín", lat: 52.5, lon: 13.4,
    clima: "10°C prom.", costo_vida: 55, alimentos: 48, vivienda: 50, transporte: 55 },
  { pais: "Portugal", ciudad: "Lisboa", lat: 38.7, lon: -9.1,
    clima: "18°C prom.", costo_vida: 38, alimentos: 40, vivienda: 34, transporte: 38 },
  { pais: "Estados Unidos", ciudad: "Nueva York", lat: 40.7, lon: -74.0,
    clima: "13°C prom.", costo_vida: 100, alimentos: 100, vivienda: 100, transporte: 65 },
  { pais: "Chile", ciudad: "Santiago", lat: -33.4, lon: -70.6,
    clima: "15°C prom.", costo_vida: 35, alimentos: 38, vivienda: 30, transporte: 33 },
];

// ---- Escala de calor verde -> rojo segun costo_vida ----
const HEAT_STOPS = [
  { pct: 0,    rgb: [76, 175, 109] },
  { pct: 0.5,  rgb: [217, 195, 78] },
  { pct: 0.75, rgb: [217, 116, 58] },
  { pct: 1,    rgb: [192, 57, 43] },
];

function heatColor(valor, min, max) {
  const t = max === min ? 0.5 : (valor - min) / (max - min);
  let a = HEAT_STOPS[0], b = HEAT_STOPS[HEAT_STOPS.length - 1];
  for (let i = 0; i < HEAT_STOPS.length - 1; i++) {
    if (t >= HEAT_STOPS[i].pct && t <= HEAT_STOPS[i + 1].pct) {
      a = HEAT_STOPS[i]; b = HEAT_STOPS[i + 1]; break;
    }
  }
  const span = (b.pct - a.pct) || 1;
  const lt = (t - a.pct) / span;
  const r = Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * lt);
  const g = Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * lt);
  const bl = Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * lt);
  return `rgb(${r}, ${g}, ${bl})`;
}

// tiles OpenStreetMap estandar (gratis, sin API key, nunca la va a pedir)
// se aplica un filtro CSS para lograr el look oscuro navy que combina con la paleta
const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIB =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export default function MapaMundi({ paises = PAISES_MOCK, onSelectPais }) {
  const [hover, setHover] = useState(null); // { pais, x, y } — vista previa rápida
  const [pinned, setPinned] = useState(null); // { pais, x, y } — tarjeta fijada por click

  const { min, max } = useMemo(() => {
    const valores = paises.map((p) => p.costo_vida);
    return { min: Math.min(...valores), max: Math.max(...valores) };
  }, [paises]);

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh", background: "#0d1826" }}>
      <style>{`
        .noma-tiles-dark {
          filter: invert(1) hue-rotate(180deg) brightness(0.92) contrast(0.9) saturate(0.6);
        }
      `}</style>
      <MapContainer
        center={[15, -20]}
        zoom={3}
        minZoom={2}
        maxBounds={[[-85, -180], [85, 180]]}
        style={{ width: "100%", height: "100%" }}
        zoomControl={true}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIB} className="noma-tiles-dark" />

        {paises.map((p) => {
          const color = heatColor(p.costo_vida, min, max);
          return (
            <CircleMarker
              key={p.pais}
              center={[p.lat, p.lon]}
              radius={9}
              pathOptions={{
                color: "#0d1826",
                weight: 1.5,
                fillColor: color,
                fillOpacity: 0.9,
              }}
              eventHandlers={{
                mouseover: (e) => {
                  if (pinned) return; // si ya hay una tarjeta fijada, no molestar con el preview
                  const point = e.target._map.latLngToContainerPoint(e.latlng);
                  setHover({ pais: p, x: point.x, y: point.y });
                },
                mousemove: (e) => {
                  if (pinned) return;
                  const point = e.target._map.latLngToContainerPoint(e.latlng);
                  setHover({ pais: p, x: point.x, y: point.y });
                },
                mouseout: () => setHover(null),
                click: (e) => {
                  const point = e.target._map.latLngToContainerPoint(e.latlng);
                  setHover(null);
                  setPinned({ pais: p, x: point.x, y: point.y });
                },
              }}
            />
          );
        })}
      </MapContainer>

      {/* Header flotante */}
      <div style={headerStyle}>
        <div style={eyebrowStyle}>NomaData · LATAM ⇄ Europa &amp; América</div>
        <h1 style={h1Style}>¿Dónde rinde mejor la vida?</h1>
        <p style={subStyle}>Pasa el cursor para vista previa · click para fijar y ver más</p>
      </div>

      {/* Leyenda de calor */}
      <div style={legendStyle}>
        <div style={legendTitleStyle}>Costo de vida</div>
        <div style={legendBarStyle} />
        <div style={legendLabelsStyle}>
          <span>Barato</span>
          <span>Caro</span>
        </div>
      </div>

      {/* Tarjeta de vista previa rápida (hover, no clickeable, sigue al mouse) */}
      {hover && !pinned && (
        <div
          style={{
            ...cardStyle,
            left: Math.min(hover.x + 16, window.innerWidth - 252),
            top: Math.min(hover.y + 16, window.innerHeight - 230),
            pointerEvents: "none",
          }}
        >
          <CardContent pais={hover.pais} />
        </div>
      )}

      {/* Tarjeta fijada por click — clickeable, con boton Ver mas y cerrar */}
      {pinned && (
        <div
          style={{
            ...cardStyle,
            left: Math.min(pinned.x + 16, window.innerWidth - 252),
            top: Math.min(pinned.y + 16, window.innerHeight - 260),
            pointerEvents: "auto",
          }}
        >
          <button
            onClick={() => setPinned(null)}
            style={closeButtonStyle}
            aria-label="Cerrar"
          >
            ✕
          </button>
          <CardContent pais={pinned.pais} />
          <button
            style={verMasButtonStyle}
            onClick={() => {
              if (onSelectPais) onSelectPais(pinned.pais);
              // Aqui enganchas la navegacion al detalle completo del pais
            }}
          >
            Ver más detalles →
          </button>
        </div>
      )}
    </div>
  );
}

function CardContent({ pais }) {
  return (
    <>
      <div style={cardHeadStyle}>
        <span style={cardCountryStyle}>{pais.pais}</span>
        <span style={cardCityStyle}>{pais.ciudad}</span>
      </div>
      <div style={cardBodyStyle}>
        <MetricRow icon="☀️" label="Clima" value={pais.clima} />
        <MetricRow icon="💰" label="Costo de vida" value={pais.costo_vida} />
        <MetricRow icon="🍽️" label="Alimentación" value={pais.alimentos} />
        <MetricRow icon="🏠" label="Vivienda" value={pais.vivienda} />
        <MetricRow icon="🚌" label="Transporte" value={pais.transporte} />
      </div>
    </>
  );
}

function MetricRow({ icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ width: 16, textAlign: "center", fontSize: 12 }}>{icon}</span>
      <span style={{ flex: 1, fontSize: 10.5, color: "#93a4bd" }}>{label}</span>
      <span style={{ fontSize: 11.5, fontWeight: 600, color: "#f2ece0" }}>{value}</span>
    </div>
  );
}

// ---- estilos inline (mueve a CSS/Tailwind cuando integres a tu proyecto) ----
const headerStyle = {
  position: "absolute", top: 20, left: 24, zIndex: 500,
  fontFamily: "'Iowan Old Style', Georgia, serif", color: "#f2ece0",
  pointerEvents: "none", maxWidth: 460,
};
const eyebrowStyle = {
  fontFamily: "'Helvetica Neue', Arial, sans-serif", letterSpacing: "0.22em",
  textTransform: "uppercase", fontSize: 11, color: "#c9a34e", marginBottom: 6,
};
const h1Style = { fontSize: 24, fontWeight: 600, margin: "0 0 4px 0" };
const subStyle = {
  fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 12.5,
  color: "#93a4bd", margin: 0,
};
const legendStyle = {
  position: "absolute", top: 20, right: 20, zIndex: 500,
  background: "rgba(13, 24, 38, 0.85)", border: "1px solid #24405c",
  borderRadius: 6, padding: "8px 12px 9px",
  fontFamily: "'Helvetica Neue', Arial, sans-serif",
};
const legendTitleStyle = {
  fontSize: 9, letterSpacing: "0.06em", textTransform: "uppercase",
  color: "#93a4bd", marginBottom: 5,
};
const legendBarStyle = {
  width: 140, height: 6, borderRadius: 3,
  background: "linear-gradient(90deg, #4caf6d, #d9c34e, #d9743a, #c0392b)",
};
const legendLabelsStyle = {
  display: "flex", justifyContent: "space-between", fontSize: 9,
  color: "#93a4bd", marginTop: 4,
};
const cardStyle = {
  position: "absolute", zIndex: 600, width: 236,
  background: "linear-gradient(180deg, #17273f, #101c30)",
  border: "1px solid rgba(201,163,78,0.35)", borderRadius: 6,
  boxShadow: "0 18px 40px rgba(0,0,0,0.45)", pointerEvents: "none",
  fontFamily: "'Iowan Old Style', Georgia, serif", color: "#f2ece0",
  overflow: "hidden",
};
const cardHeadStyle = {
  display: "flex", alignItems: "baseline", justifyContent: "space-between",
  padding: "10px 12px 8px", borderBottom: "1px dashed rgba(242,236,224,0.25)",
};
const cardCountryStyle = { fontSize: 15, fontWeight: 600 };
const cardCityStyle = {
  fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 10,
  color: "#c9a34e", textTransform: "uppercase", letterSpacing: "0.08em",
};
const cardBodyStyle = {
  padding: "10px 12px 12px", fontFamily: "'Helvetica Neue', Arial, sans-serif",
  display: "flex", flexDirection: "column", gap: 7,
};
const cardFootStyle = {
  fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9,
  color: "#93a4bd", textAlign: "center", padding: "6px 0 9px",
  letterSpacing: "0.04em",
};
const closeButtonStyle = {
  position: "absolute", top: 6, right: 6, width: 20, height: 20,
  border: "none", borderRadius: 4, background: "rgba(242,236,224,0.08)",
  color: "#93a4bd", fontSize: 11, cursor: "pointer", lineHeight: 1,
};
const verMasButtonStyle = {
  display: "block", width: "calc(100% - 24px)", margin: "0 12px 12px",
  padding: "8px 10px", borderRadius: 6, border: "1px solid #c9a34e",
  background: "transparent", color: "#c9a34e", fontSize: 11.5,
  fontFamily: "'Helvetica Neue', Arial, sans-serif", fontWeight: 600,
  cursor: "pointer", textAlign: "center",
};
