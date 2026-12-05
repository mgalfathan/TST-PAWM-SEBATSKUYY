// Helper tampilan: jarak, durasi, estimasi biaya, tanggal. Tanpa dependensi native, mudah dites.
import { useEffect, useState } from 'react';

// Titik acuan jarak: Kampus ITB Ganesha (app belum memakai GPS).
export const REFERENCE = { lat: -6.8933, lng: 107.6105, name: 'Kampus ITB' };
export const CAMPUS_ZONES = ['Z-ITB', 'Z-DIPATIUKUR'];

export function distanceKm(lat1, lon1, lat2 = REFERENCE.lat, lon2 = REFERENCE.lng) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const km = (d) => `${d.toFixed(1).replace('.', ',')} km`;

const pad = (n) => String(n).padStart(2, '0');

// 4360 detik -> "01:12:40"
export function clockDuration(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`;
}

// 73 -> "1 jam 13 menit"
export function humanMinutes(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} menit`;
  return m ? `${h} jam ${m} menit` : `${h} jam`;
}

// Sama dengan aturan backend: durasi dibulatkan ke atas per jam.
export function estimateCost(startedAt, tariffPerHour, now = Date.now()) {
  const minutes = Math.max(1, Math.ceil((now - new Date(startedAt).getTime()) / 60000));
  const hours = Math.ceil(minutes / 60);
  const nextHourIn = hours * 60 - minutes;
  return { minutes, hours, amount: hours * tariffPerHour, nextHourIn };
}

export const timeOf = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');

export const dateLabel = (iso) =>
  new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });

export const monthLabel = (date = new Date()) => date.toLocaleDateString('id-ID', { month: 'long' });

// "CIWALK-P101" -> "P1-01", "ITB-A05" -> "A05" (prefiks zona sudah tampil di nama zona).
export function slotLabel(code) {
  const short = String(code || '').split('-').slice(1).join('-') || String(code || '');
  const level = short.match(/^([A-Z]\d)(\d{2})$/);
  return level ? `${level[1]}-${level[2]}` : short;
}

// Nama ditulis dengan huruf kapital di awal tiap kata.
export const titleCase = (str) => String(str || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

// Waktu sekarang yang diperbarui tiap interval (untuk timer).
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
