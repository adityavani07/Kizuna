import { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Map, MapPin, Calendar, Users, Zap, Navigation2 } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAppStore } from '../store';
import './MapView.css';

// Fix Leaflet default icon issue with bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const typeColors = { sports: '#10b981', gaming: '#7c3aed', anime: '#ec4899', food: '#f59e0b', music: '#06b6d4', event: '#f59e0b', hobby: '#a855f7', study: '#3b82f6', bikes: '#ef4444', emergency: '#dc2626' };

// City coordinates lookup
const cityCoords = {
  'Surat': [21.1702, 72.8311],
  'Ahmedabad': [23.0225, 72.5714],
  'Mumbai': [19.0760, 72.8777],
  'Delhi': [28.6139, 77.2090],
  'Bangalore': [12.9716, 77.5946],
  'All': [22.5, 75.0], // Center of India
};

// Create custom colored marker
function createColorIcon(color) {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="background:${color};width:28px;height:28px;border-radius:50%;border:3px solid rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;box-shadow:0 0 16px ${color}60, 0 2px 8px rgba(0,0,0,0.3);">
             <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
           </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30],
  });
}

// Component to recenter map when city changes
function RecenterMap({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom]);
  return null;
}

export default function MapView() {
  const { events, posts, fetchEvents, fetchPosts, selectedCity } = useAppStore();
  const [view, setView] = useState('events');

  useEffect(() => {
    fetchEvents(selectedCity);
    fetchPosts(selectedCity);
  }, [selectedCity]);

  const items = view === 'events' ? events : posts;

  // Get center coordinates for current city
  const center = cityCoords[selectedCity] || cityCoords['All'];
  const zoom = selectedCity === 'All' ? 5 : 12;

  // Generate marker data with coordinates
  const markers = useMemo(() => {
    return items.map((item, i) => {
      const isEvent = view === 'events';
      const lat = item.latitude || center[0] + (Math.sin(i * 3.7) * 0.02);
      const lng = item.longitude || center[1] + (Math.cos(i * 2.3) * 0.02);
      const color = typeColors[isEvent ? item.category : item.type] || '#7c3aed';
      return { ...item, lat, lng, color, isEvent };
    });
  }, [items, view, center]);

  return (
    <div className="map-page">
      <header className="events-header">
        <div>
          <h1 className="page-title">Map <Map size={20} className="neon-text" /></h1>
          <p className="page-subtitle">What's happening around {selectedCity}</p>
        </div>
        <div className="map-view-toggle">
          <button className={`filter-chip ${view === 'events' ? 'active' : ''}`} onClick={() => setView('events')}>
            <Calendar size={14} /> Events
          </button>
          <button className={`filter-chip ${view === 'posts' ? 'active' : ''}`} onClick={() => setView('posts')}>
            <Zap size={14} /> Posts
          </button>
        </div>
      </header>

      <div className="map-container-wrap glass-card">
        <MapContainer
          center={center}
          zoom={zoom}
          className="leaflet-map"
          zoomControl={false}
          attributionControl={false}
        >
          <RecenterMap center={center} zoom={zoom} />
          {/* Dark cyberpunk themed tiles */}
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>'
          />

          {markers.map(m => (
            <Marker key={m.id} position={[m.lat, m.lng]} icon={createColorIcon(m.color)}>
              <Popup className="kizuna-popup">
                <div className="popup-content">
                  <div className="popup-badge" style={{ background: `${m.color}20`, color: m.color }}>
                    {m.isEvent ? m.category : m.type}
                  </div>
                  <h3 className="popup-title">{m.isEvent ? m.title : (m.content || '').substring(0, 80)}</h3>
                  {m.isEvent && m.venue && (
                    <div className="popup-venue">📍 {m.venue}</div>
                  )}
                  {m.isEvent && (
                    <div className="popup-meta">
                      <span>👥 {m.currentParticipants || 0} going</span>
                      {m.startTime && <span>📅 {new Date(m.startTime).toLocaleDateString()}</span>}
                    </div>
                  )}
                  {!m.isEvent && m.user && (
                    <div className="popup-author">by {m.user.displayName}</div>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {items.length === 0 && (
          <div className="map-empty-overlay">
            <span style={{ fontSize: '2.5rem' }}>🗺️</span>
            <h3>No {view} to show</h3>
            <p>There are no {view} in {selectedCity} yet</p>
          </div>
        )}
      </div>

      {/* List view below map */}
      <div className="map-list">
        {items.slice(0, 8).map((item, i) => {
          const isEvent = view === 'events';
          const color = typeColors[isEvent ? item.category : item.type] || '#7c3aed';
          return (
            <motion.div key={item.id} className="map-list-item glass-card" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
              <div className="map-list-color" style={{ background: color }} />
              <div className="map-list-info">
                <h4>{isEvent ? item.title : (item.content || '').substring(0, 80)}</h4>
                <div className="map-list-meta">
                  <span style={{ color }}>{isEvent ? item.category : item.type}</span>
                  {isEvent && item.venue && <span><MapPin size={10} /> {item.venue}</span>}
                  <span>{item.area || item.city || selectedCity}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
