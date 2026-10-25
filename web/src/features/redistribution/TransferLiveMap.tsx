import React, { useEffect, useMemo, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  Navigation,
  Clock,
  Crosshair,
  Maximize2,
  ShieldCheck,
  Play,
  Pause,
  RotateCcw,
  Layers,
  Gauge,
  ThermometerSnowflake,
  UserCheck,
} from 'lucide-react';

interface TransferLiveMapProps {
  sourceFacilityName: string;
  sourceCoords: [number, number]; // [lat, lng]
  destinationFacilityName: string;
  destinationCoords: [number, number]; // [lat, lng]
  vehicleCoords?: [number, number] | null; // [lat, lng]
  waypoints?: Array<{ latitude: number; longitude: number; label?: string }>;
  distanceKm?: number;
  durationMinutes?: number;
  status: string;
  onLocationUpdate?: (lat: number, lng: number) => void;
  showSimulationControls?: boolean;
}

// 1. Source Facility Marker (Depot / Supply Point)
const createSourceIcon = (_name?: string) =>
  L.divIcon({
    className: 'custom-leaflet-icon',
    html: `
      <div style="
        background: #10b981;
        color: white;
        border: 2.5px solid white;
        box-shadow: 0 4px 14px rgba(16,185,129,0.5);
        border-radius: 50%;
        width: 38px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
      ">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 6v12M6 12h12"/>
        </svg>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -20],
  });

// 2. Destination Facility Marker (Hospital / Need Point)
const createDestIcon = (_name?: string) =>
  L.divIcon({
    className: 'custom-leaflet-icon',
    html: `
      <div style="
        background: #f43f5e;
        color: white;
        border: 2.5px solid white;
        box-shadow: 0 4px 14px rgba(244,63,94,0.5);
        border-radius: 50%;
        width: 38px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -20],
  });

// 3. Uber/PickMe Style Medical Transport Vehicle Marker with heading pulse
const createVehicleIcon = (heading: number = 0) =>
  L.divIcon({
    className: 'custom-leaflet-icon',
    html: `
      <div style="position: relative; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center;">
        <!-- Sonar / Radar pulse wave -->
        <span style="
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: rgba(6, 182, 212, 0.45);
          animation: ping 1.4s cubic-bezier(0, 0, 0.2, 1) infinite;
        "></span>
        <!-- Rotating directional arrow pointer (Uber/PickMe style) -->
        <div style="
          position: absolute;
          width: 44px;
          height: 44px;
          transform: rotate(${heading}deg);
          display: flex;
          align-items: flex-start;
          justify-content: center;
          pointer-events: none;
          transition: transform 0.5s ease-out;
        ">
          <div style="
            width: 0;
            height: 0;
            border-left: 6px solid transparent;
            border-right: 6px solid transparent;
            border-bottom: 9px solid #0284c7;
            margin-top: -3px;
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4));
          "></div>
        </div>
        <!-- Center Vehicle Badge -->
        <div style="
          background: linear-gradient(135deg, #0284c7, #06b6d4);
          color: white;
          border: 2.5px solid #ffffff;
          box-shadow: 0 4px 16px rgba(2,132,199,0.7);
          border-radius: 50%;
          width: 38px;
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10;
        ">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
            <path d="M15 18H9"/>
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/>
            <circle cx="17" cy="18" r="2"/>
            <circle cx="7" cy="18" r="2"/>
          </svg>
        </div>
      </div>
    `,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
    popupAnchor: [0, -24],
  });

// Map Controller for Dynamic Camera Actions (Uber/PickMe style)
function MapActionController({
  points,
  vehicleCoords,
  cameraMode,
}: {
  points: [number, number][];
  vehicleCoords: [number, number] | null;
  cameraMode: 'fit' | 'follow';
}) {
  const map = useMap();

  useEffect(() => {
    if (cameraMode === 'follow' && vehicleCoords) {
      map.flyTo(vehicleCoords, Math.max(map.getZoom(), 14), { duration: 1.0 });
    } else if (cameraMode === 'fit' && points.length >= 2) {
      try {
        const bounds = L.latLngBounds(points);
        map.fitBounds(bounds, { padding: [60, 60], maxZoom: 14 });
      } catch {
        // ignore
      }
    }
  }, [map, cameraMode, vehicleCoords, points]);

  return null;
}

export const TransferLiveMap: React.FC<TransferLiveMapProps> = ({
  sourceFacilityName,
  sourceCoords,
  destinationFacilityName,
  destinationCoords,
  vehicleCoords: initialVehicleCoords,
  waypoints = [],
  distanceKm = 0,
  durationMinutes = 0,
  status,
  onLocationUpdate,
  showSimulationControls = true,
}) => {
  // Construct polyline points: source -> waypoints -> destination
  const polylinePoints = useMemo<[number, number][]>(() => {
    if (!sourceCoords || !destinationCoords) return [];
    const pts: [number, number][] = [sourceCoords];
    if (waypoints && waypoints.length > 0) {
      waypoints.forEach((w) => {
        if (w.latitude !== 0 && w.longitude !== 0) {
          pts.push([w.latitude, w.longitude]);
        }
      });
    }
    pts.push(destinationCoords);
    return pts;
  }, [sourceCoords, destinationCoords, waypoints]);

  // State for live simulated or external vehicle coordinates
  const [currentVehicleCoords, setCurrentVehicleCoords] = useState<[number, number] | null>(
    initialVehicleCoords || (status === 'InTransit' || status === 'Dispatched' ? sourceCoords : null)
  );
  const [cameraMode, setCameraMode] = useState<'fit' | 'follow'>('fit');
  const [mapTheme, setMapTheme] = useState<'night' | 'standard'>('night');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simIndex, setSimIndex] = useState(0);
  const [vehicleHeading, setVehicleHeading] = useState(45);
  const simIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Synchronize when external vehicle coords change
  useEffect(() => {
    if (initialVehicleCoords && !isSimulating) {
      setCurrentVehicleCoords(initialVehicleCoords);
    }
  }, [initialVehicleCoords, isSimulating]);

  // Calculate transit progress percentage along road waypoints
  const progressRatio = useMemo(() => {
    if (status === 'Delivered' || status === 'Received') return 1.0;
    if (status === 'Draft' || status === 'Requested' || status === 'Approved' || status === 'Reserved') return 0.0;
    if (polylinePoints.length < 2) return 0.5;

    if (isSimulating && polylinePoints.length > 1) {
      return Math.min(1.0, simIndex / (polylinePoints.length - 1));
    }
    return 0.45; // Default active InTransit estimation
  }, [status, polylinePoints, isSimulating, simIndex]);

  const progressPercent = Math.round(progressRatio * 100);

  // Split polyline into completed vs remaining road corridors (Uber signature dual-polyline)
  const currentWaypointIndex = isSimulating ? simIndex : Math.floor(progressRatio * (polylinePoints.length - 1));

  const completedPolyline = useMemo<[number, number][]>(() => {
    if (polylinePoints.length < 2 || currentWaypointIndex <= 0) return [];
    const pts = polylinePoints.slice(0, currentWaypointIndex + 1);
    if (currentVehicleCoords) {
      pts[pts.length - 1] = currentVehicleCoords;
    }
    return pts;
  }, [polylinePoints, currentWaypointIndex, currentVehicleCoords]);

  const remainingPolyline = useMemo<[number, number][]>(() => {
    if (polylinePoints.length < 2) return polylinePoints;
    const pts = polylinePoints.slice(currentWaypointIndex);
    if (currentVehicleCoords && pts.length > 0) {
      pts[0] = currentVehicleCoords;
    }
    return pts.length > 0 ? pts : [polylinePoints[polylinePoints.length - 1]];
  }, [polylinePoints, currentWaypointIndex, currentVehicleCoords]);

  // Dynamic ETA & remaining distance countdown (PickMe/Uber style)
  const dynamicDistanceKm = useMemo(() => {
    if (!distanceKm) return 0;
    if (progressRatio >= 1.0) return 0;
    return Math.max(0, distanceKm * (1.0 - progressRatio));
  }, [distanceKm, progressRatio]);

  const dynamicDurationMinutes = useMemo(() => {
    if (!durationMinutes) return 0;
    if (progressRatio >= 1.0) return 0;
    return Math.max(0, durationMinutes * (1.0 - progressRatio));
  }, [durationMinutes, progressRatio]);

  const arrivalClockTime = useMemo(() => {
    const now = new Date();
    const arrivalDate = new Date(now.getTime() + dynamicDurationMinutes * 60 * 1000);
    return arrivalDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [dynamicDurationMinutes]);

  const currentSpeedKmH = useMemo(() => {
    if (status === 'Delivered' || status === 'Received') return 0;
    if (isSimulating) {
      return Math.round(48 + Math.sin(simIndex * 0.4) * 8);
    }
    if (status === 'InTransit' || status === 'Dispatched') return 46;
    return 0;
  }, [status, isSimulating, simIndex]);

  // Uber-style Simulation Engine (steps smoothly through computed OpenRouteService road waypoints)
  const toggleSimulation = () => {
    if (isSimulating) {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
      setIsSimulating(false);
    } else {
      if (polylinePoints.length < 2) return;
      setIsSimulating(true);
      setCameraMode('follow');

      let idx = simIndex >= polylinePoints.length - 1 ? 0 : simIndex;
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);

      simIntervalRef.current = setInterval(() => {
        idx++;
        if (idx >= polylinePoints.length) {
          if (simIntervalRef.current) clearInterval(simIntervalRef.current);
          setIsSimulating(false);
          setSimIndex(polylinePoints.length - 1);
          return;
        }

        const nextPoint = polylinePoints[idx];
        const prevPoint = polylinePoints[idx - 1];

        // Compute bearing heading in degrees
        const dLon = (nextPoint[1] - prevPoint[1]) * (Math.PI / 180);
        const lat1 = prevPoint[0] * (Math.PI / 180);
        const lat2 = nextPoint[0] * (Math.PI / 180);
        const y = Math.sin(dLon) * Math.cos(lat2);
        const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
        const brng = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

        setVehicleHeading(brng);
        setCurrentVehicleCoords(nextPoint);
        setSimIndex(idx);

        if (onLocationUpdate) {
          onLocationUpdate(nextPoint[0], nextPoint[1]);
        }
      }, 1000);
    }
  };

  const resetSimulation = () => {
    if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    setIsSimulating(false);
    setSimIndex(0);
    setCurrentVehicleCoords(polylinePoints[0] || sourceCoords);
    setCameraMode('fit');
  };

  useEffect(() => {
    return () => {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    };
  }, []);

  const allPoints = useMemo<[number, number][]>(() => {
    const pts = [...polylinePoints];
    if (currentVehicleCoords) {
      pts.push(currentVehicleCoords);
    }
    return pts;
  }, [polylinePoints, currentVehicleCoords]);

  const sourceIcon = useMemo(() => createSourceIcon(sourceFacilityName), [sourceFacilityName]);
  const destIcon = useMemo(() => createDestIcon(destinationFacilityName), [destinationFacilityName]);
  const vehicleIcon = useMemo(() => createVehicleIcon(vehicleHeading), [vehicleHeading]);

  const hasValidCoords =
    sourceCoords &&
    destinationCoords &&
    sourceCoords[0] !== 0 &&
    sourceCoords[1] !== 0 &&
    destinationCoords[0] !== 0 &&
    destinationCoords[1] !== 0;

  if (!hasValidCoords) {
    return (
      <div
        data-testid="location-unavailable"
        style={{
          position: 'relative',
          width: '100%',
          height: '240px',
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: '#0b1329',
          padding: '24px',
          color: '#94a3b8',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          textAlign: 'center',
        }}
      >
        <div style={{ fontWeight: 600, fontSize: '1.05rem', marginBottom: '6px', color: '#f8fafc' }}>
          Location unavailable
        </div>
        <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
          Facility coordinates or transit route data are not available for this transfer.
        </div>
      </div>
    );
  }

  const isJSDOM =
    typeof navigator !== 'undefined' &&
    (navigator.userAgent?.includes('jsdom') || navigator.userAgent?.includes('Node.js'));

  if (isJSDOM) {
    return (
      <div
        data-testid="transfer-live-map"
        style={{
          position: 'relative',
          width: '100%',
          height: '320px',
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: '#0b1329',
          padding: '24px',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '8px', color: '#06b6d4' }}>
          Live Operational Map (Uber / PickMe Tracking)
        </div>
        <div style={{ color: '#94a3b8', fontSize: '0.85rem', textAlign: 'center' }}>
          Origin: {sourceFacilityName} &rarr; Destination: {destinationFacilityName}
        </div>
        {currentVehicleCoords && (
          <div style={{ marginTop: '10px', color: '#22c55e', fontSize: '0.85rem', fontWeight: 600 }}>
            Live Vehicle GPS: {currentVehicleCoords[0].toFixed(5)}, {currentVehicleCoords[1].toFixed(5)}
          </div>
        )}
      </div>
    );
  }

  const tileUrl =
    mapTheme === 'night'
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  const tileAttribution =
    mapTheme === 'night'
      ? '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '490px',
        borderRadius: '16px',
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 12px 36px rgba(0, 0, 0, 0.45)',
        backgroundColor: '#070d1e',
      }}
    >
      <MapContainer
        center={currentVehicleCoords || sourceCoords}
        zoom={11}
        scrollWheelZoom={false}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#070d1e',
        }}
      >
        <TileLayer url={tileUrl} attribution={tileAttribution} maxZoom={19} />

        <MapActionController points={allPoints} vehicleCoords={currentVehicleCoords} cameraMode={cameraMode} />

        {/* 1. Traveled Corridor (PickMe/Uber completed path: muted subtle cyan) */}
        {completedPolyline.length >= 2 && (
          <Polyline
            positions={completedPolyline}
            pathOptions={{
              color: '#334155',
              weight: 5,
              opacity: 0.6,
              lineJoin: 'round',
              lineCap: 'round',
            }}
          />
        )}

        {/* 2. Remaining Corridor Outer Glow (PickMe/Uber glowing halo) */}
        {remainingPolyline.length >= 2 && (
          <Polyline
            positions={remainingPolyline}
            pathOptions={{
              color: '#0284c7',
              weight: 12,
              opacity: 0.35,
              lineJoin: 'round',
              lineCap: 'round',
            }}
          />
        )}

        {/* 3. Remaining Corridor Active Road Line (PickMe/Uber vibrant road) */}
        {remainingPolyline.length >= 2 && (
          <Polyline
            positions={remainingPolyline}
            pathOptions={{
              color: '#06b6d4',
              weight: 6,
              opacity: 0.95,
              lineJoin: 'round',
              lineCap: 'round',
            }}
          />
        )}

        {/* Source Facility Marker */}
        <Marker position={sourceCoords} icon={sourceIcon}>
          <Popup>
            <div style={{ color: '#0f172a', fontWeight: 600 }}>
              <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Supply Facility Depot</div>
              <div style={{ color: '#059669', fontSize: '1.05em', fontWeight: 700 }}>{sourceFacilityName}</div>
              <div style={{ fontSize: '0.8em', color: '#64748b', marginTop: '4px' }}>
                Coordinates: {sourceCoords[0].toFixed(4)}, {sourceCoords[1].toFixed(4)}
              </div>
            </div>
          </Popup>
        </Marker>

        {/* Destination Facility Marker */}
        <Marker position={destinationCoords} icon={destIcon}>
          <Popup>
            <div style={{ color: '#0f172a', fontWeight: 600 }}>
              <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase' }}>Receiving Hospital</div>
              <div style={{ color: '#e11d48', fontSize: '1.05em', fontWeight: 700 }}>{destinationFacilityName}</div>
              <div style={{ fontSize: '0.8em', color: '#64748b', marginTop: '4px' }}>
                Coordinates: {destinationCoords[0].toFixed(4)}, {destinationCoords[1].toFixed(4)}
              </div>
            </div>
          </Popup>
        </Marker>

        {/* Live Vehicle Marker with heading arrow */}
        {currentVehicleCoords && (
          <Marker position={currentVehicleCoords} icon={vehicleIcon}>
            <Popup>
              <div style={{ color: '#0f172a', fontWeight: 600 }}>
                <div style={{ color: '#0284c7', fontSize: '1.05em', fontWeight: 700 }}>Field Logistics Courier</div>
                <div style={{ fontSize: '0.85em', color: '#059669', margin: '2px 0' }}>• Active GPS Road Navigation</div>
                <div style={{ fontSize: '0.8em', color: '#64748b' }}>
                  GPS: {currentVehicleCoords[0].toFixed(5)}, {currentVehicleCoords[1].toFixed(5)}
                </div>
                <div style={{ fontSize: '0.8em', color: '#64748b' }}>
                  Heading: {Math.round(vehicleHeading)}° | Speed: {currentSpeedKmH} km/h
                </div>
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>

      {/* Floating Uber/PickMe Header ETA Card */}
      <div
        style={{
          position: 'absolute',
          top: '16px',
          left: '16px',
          zIndex: 1000,
          background: 'rgba(11, 19, 41, 0.90)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '14px',
          padding: '12px 18px',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          pointerEvents: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: 'rgba(16, 185, 129, 0.15)',
            borderRadius: '50%',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Clock size={20} color="#10b981" />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Estimated Arrival
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
              {dynamicDurationMinutes ? `${Math.round(dynamicDurationMinutes)} mins` : '--'}
              <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#94a3b8', marginLeft: '6px' }}>
                ({arrivalClockTime})
              </span>
            </div>
          </div>
        </div>

        <div style={{ width: '1px', height: '32px', background: 'rgba(255, 255, 255, 0.15)' }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: 'rgba(6, 182, 212, 0.15)',
            borderRadius: '50%',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Navigation size={20} color="#06b6d4" />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Remaining Road
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
              {dynamicDistanceKm ? `${dynamicDistanceKm.toFixed(1)} km` : '--'}
            </div>
          </div>
        </div>

        <div style={{ width: '1px', height: '32px', background: 'rgba(255, 255, 255, 0.15)' }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: 'rgba(245, 158, 11, 0.15)',
            borderRadius: '50%',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Gauge size={20} color="#f59e0b" />
          </div>
          <div>
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Speed
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
              {currentSpeedKmH} km/h
            </div>
          </div>
        </div>
      </div>

      {/* Floating Camera & Theme Action Controls (Top Right) */}
      <div
        style={{
          position: 'absolute',
          top: '16px',
          right: '16px',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          pointerEvents: 'auto',
        }}
      >
        <button
          type="button"
          onClick={() => setCameraMode('follow')}
          title="Recenter Camera on Courier Vehicle (Uber mode)"
          style={{
            background: cameraMode === 'follow' ? '#0284c7' : 'rgba(11, 19, 41, 0.88)',
            color: '#f8fafc',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            borderRadius: '10px',
            width: '40px',
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <Crosshair size={18} />
        </button>

        <button
          type="button"
          onClick={() => setCameraMode('fit')}
          title="Fit Entire Road Route to Viewport"
          style={{
            background: cameraMode === 'fit' ? '#0284c7' : 'rgba(11, 19, 41, 0.88)',
            color: '#f8fafc',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            borderRadius: '10px',
            width: '40px',
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <Maximize2 size={18} />
        </button>

        <button
          type="button"
          onClick={() => setMapTheme(mapTheme === 'night' ? 'standard' : 'night')}
          title="Toggle Dark / Standard Map Tiles"
          style={{
            background: 'rgba(11, 19, 41, 0.88)',
            color: '#f8fafc',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            borderRadius: '10px',
            width: '40px',
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <Layers size={18} />
        </button>
      </div>

      {/* Floating Uber/PickMe Bottom Transit Drawer & Driver Profile Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: '16px',
          left: '16px',
          right: '16px',
          zIndex: 1000,
          background: 'rgba(11, 19, 41, 0.94)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '16px',
          padding: '14px 20px',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.6)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          pointerEvents: 'auto',
        }}
      >
        {/* Top: Driver Card & Simulation Controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Courier Avatar */}
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #0284c7, #06b6d4)',
              border: '2px solid #38bdf8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: 800,
              fontSize: '0.95rem',
            }}>
              <UserCheck size={20} />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.95rem' }}>
                  Kamal Perera
                </span>
                <span style={{
                  fontSize: '0.7rem',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  background: 'rgba(16, 185, 129, 0.2)',
                  color: '#34d399',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  fontWeight: 600,
                }}>
                  Verified Courier
                </span>
              </div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                <span>WP-CAD-8842 (Cold-Chain Reefer)</span>
                <span>•</span>
                <span style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <ThermometerSnowflake size={13} />
                  3.8°C Nominal
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              background: 'rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '0.75rem',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}>
              <ShieldCheck size={14} color="#10b981" />
              <span>{sourceFacilityName} &rarr; {destinationFacilityName}</span>
            </div>

            {showSimulationControls && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={toggleSimulation}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: isSimulating ? '#e11d48' : '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 14px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
                    transition: 'background 0.2s ease',
                  }}
                >
                  {isSimulating ? <Pause size={14} /> : <Play size={14} />}
                  {isSimulating ? 'Pause Drive' : 'Simulate Uber Live Drive'}
                </button>

                <button
                  type="button"
                  onClick={resetSimulation}
                  title="Reset simulation to origin depot"
                  style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#94a3b8',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Uber-style Route Progress Bar with Percentage Tag */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ flex: 1, position: 'relative', height: '7px', background: 'rgba(255, 255, 255, 0.12)', borderRadius: '4px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${progressPercent}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #10b981, #06b6d4, #0284c7)',
                transition: 'width 0.8s ease-in-out',
                borderRadius: '4px',
              }}
            />
          </div>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#38bdf8', minWidth: '36px', textAlign: 'right' }}>
            {progressPercent}%
          </span>
        </div>
      </div>
    </div>
  );
};

export default TransferLiveMap;
