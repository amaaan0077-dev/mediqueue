'use client'
import { useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet'
import L from 'leaflet'
import type { Hospital } from '@/lib/types'

const hospitalIcon = L.divIcon({
  className: '',
  html: `<div style="
    width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
    background:hsl(210 88% 45%);border:3px solid white;
    box-shadow:0 4px 12px hsl(210 88% 45% / .5);
    display:flex;align-items:center;justify-content:center;
  "><div style="transform:rotate(45deg);font-size:16px;">🏥</div></div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  popupAnchor: [0, -38],
})

const userIcon = L.divIcon({
  className: '',
  html: `<div style="
    width:16px;height:16px;border-radius:50%;
    background:hsl(152 75% 50%);border:3px solid white;
    box-shadow:0 0 0 6px hsl(152 75% 50% / .2);
  "/>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

function FlyToUser({ loc }: { loc: [number, number] }) {
  const map = useMap()
  useEffect(() => { map.setView(loc, 13) }, [map, loc])
  return null
}

interface MapViewProps {
  hospitals: Hospital[]
  userLoc: [number, number]
}

export default function MapView({ hospitals, userLoc }: MapViewProps) {
  return (
    <MapContainer
      center={userLoc}
      zoom={13}
      style={{ height: '100%', width: '100%' }}
      zoomControl={false}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
      />
      <FlyToUser loc={userLoc} />

      <Marker position={userLoc} icon={userIcon}>
        <Popup>You are here</Popup>
      </Marker>
      <Circle center={userLoc} radius={2000} pathOptions={{ color: 'hsl(152,75%,50%)', fillOpacity: .05, weight: 1 }} />

      {hospitals.map(h => (
        <Marker key={h.id} position={[h.latitude, h.longitude]} icon={hospitalIcon}>
          <Popup>
            <div style={{ minWidth: 160 }}>
              <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{h.name}</p>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>{h.address}</p>
              <a href={`/hospital/${h.id}`}
                style={{ fontSize: 12, color: 'hsl(210,88%,60%)', fontWeight: 600 }}>
                View Services →
              </a>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}