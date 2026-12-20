"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { useEffect } from "react";

export type MapVehicle = { id: string; name: string; status: string; lat: number; lng: number; detail: string };
export type MapBranch = { id: string; name: string; lat: number; lng: number; address: string };

const STATUS_COLOR: Record<string, string> = {
  AVAILABLE: "#059669",
  RESERVED: "#0284c7",
  RENTED: "#4935c8",
  MAINTENANCE: "#d97706",
  UNAVAILABLE: "#6b6b80",
};

function vehicleIcon(status: string, selected: boolean) {
  const color = STATUS_COLOR[status] ?? "#6b6b80";
  const size = selected ? 34 : 26;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:9999px;background:${color};color:#fff;font:700 11px sans-serif;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)">${status[0]}</span>`,
  });
}

const branchIcon = L.divIcon({
  className: "",
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  html: `<span style="display:grid;place-items:center;width:30px;height:30px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#16162a;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"><span style="transform:rotate(45deg);color:#fff;font:700 11px sans-serif">W</span></span>`,
});

function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 13, { duration: 0.6 });
  }, [target, map]);
  return null;
}

export default function FleetMap({ vehicles, branches, selectedId, onSelect }: { vehicles: MapVehicle[]; branches: MapBranch[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const selected = vehicles.find((v) => v.id === selectedId);
  return (
    <MapContainer
      {...(branches.length > 1
        ? { bounds: L.latLngBounds(branches.map((b) => [b.lat, b.lng] as [number, number])), boundsOptions: { padding: [30, 30] as [number, number] } }
        : { center: [56.95, 24.1] as [number, number], zoom: 9 })}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {branches.map((b) => (
        <Marker key={b.id} position={[b.lat, b.lng]} icon={branchIcon}>
          <Popup>
            <strong>WebCar {b.name}</strong>
            <br />
            {b.address}
          </Popup>
        </Marker>
      ))}
      {vehicles.map((v) => (
        <Marker key={v.id} position={[v.lat, v.lng]} icon={vehicleIcon(v.status, v.id === selectedId)} eventHandlers={{ click: () => onSelect(v.id) }} zIndexOffset={v.id === selectedId ? 1000 : 0}>
          <Popup>
            <strong>{v.name}</strong>
            <br />
            {v.detail}
            <br />
            <em>Demo position, not live GPS</em>
          </Popup>
        </Marker>
      ))}
      <FlyTo target={selected ? [selected.lat, selected.lng] : null} />
    </MapContainer>
  );
}
