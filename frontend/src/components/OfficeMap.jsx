import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { googleMapsEmbedUrl, googleMapsLink } from '../utils/maps';

const officeIcon = L.divIcon({
  className: 'map-pin map-pin-office',
  html: '<span></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const employeeIcon = L.divIcon({
  className: 'map-pin map-pin-employee',
  html: '<span></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function finitePair(latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export default function OfficeMap({
  latitude,
  longitude,
  radiusMeters = 20,
  employeePosition = null,
  interactive = false,
  onPick,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const officeMarkerRef = useRef(null);
  const circleRef = useRef(null);
  const employeeMarkerRef = useRef(null);
  const lineRef = useRef(null);
  const onPickRef = useRef(onPick);
  const interactiveRef = useRef(interactive);

  onPickRef.current = onPick;
  interactiveRef.current = interactive;

  const office = finitePair(latitude, longitude);
  const employee = employeePosition
    ? finitePair(employeePosition.latitude, employeePosition.longitude)
    : null;
  const radius = Number(radiusMeters) > 0 ? Number(radiusMeters) : 20;

  useEffect(() => {
    if (!office || !containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView(
      [office.lat, office.lng],
      18
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (event) => {
      if (!interactiveRef.current || !onPickRef.current) return;
      onPickRef.current(event.latlng.lat, event.latlng.lng);
    });

    mapRef.current = map;
    const timer = setTimeout(() => map.invalidateSize(), 80);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      officeMarkerRef.current = null;
      circleRef.current = null;
      employeeMarkerRef.current = null;
      lineRef.current = null;
    };
    // Create the map once, when the first valid office coordinate is available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(office)]);

  const officeLat = office?.lat;
  const officeLng = office?.lng;
  const employeeLat = employee?.lat;
  const employeeLng = employee?.lng;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || officeLat == null || officeLng == null) return;
    const officePoint = { lat: officeLat, lng: officeLng };
    const employeePoint =
      employeeLat == null || employeeLng == null ? null : { lat: employeeLat, lng: employeeLng };

    if (!officeMarkerRef.current) {
      const marker = L.marker([officePoint.lat, officePoint.lng], {
        icon: officeIcon,
        draggable: interactive,
        title: 'Kantor pusat',
      });
      marker.on('dragend', () => {
        const point = marker.getLatLng();
        onPickRef.current?.(point.lat, point.lng);
      });
      marker.addTo(map);
      officeMarkerRef.current = marker;
    } else {
      officeMarkerRef.current.setLatLng([officePoint.lat, officePoint.lng]);
      if (interactive) officeMarkerRef.current.dragging.enable();
      else officeMarkerRef.current.dragging.disable();
    }

    if (!circleRef.current) {
      circleRef.current = L.circle([officePoint.lat, officePoint.lng], {
        radius,
        color: '#2563eb',
        fillColor: '#2563eb',
        fillOpacity: 0.16,
        weight: 2,
      }).addTo(map);
    } else {
      circleRef.current.setLatLng([officePoint.lat, officePoint.lng]);
      circleRef.current.setRadius(radius);
    }

    if (employeePoint) {
      if (!employeeMarkerRef.current) {
        employeeMarkerRef.current = L.marker([employeePoint.lat, employeePoint.lng], {
          icon: employeeIcon,
          title: 'Lokasi karyawan',
        }).addTo(map);
      } else {
        employeeMarkerRef.current.setLatLng([employeePoint.lat, employeePoint.lng]);
      }
      const points = [
        [officePoint.lat, officePoint.lng],
        [employeePoint.lat, employeePoint.lng],
      ];
      if (!lineRef.current) {
        lineRef.current = L.polyline(points, { color: '#d97706', weight: 3, dashArray: '6 6' }).addTo(
          map
        );
      } else {
        lineRef.current.setLatLngs(points);
      }
      map.fitBounds(L.latLngBounds(points).pad(0.45), { maxZoom: 18, animate: false });
    } else {
      if (employeeMarkerRef.current) {
        employeeMarkerRef.current.remove();
        employeeMarkerRef.current = null;
      }
      if (lineRef.current) {
        lineRef.current.remove();
        lineRef.current = null;
      }
      map.panTo([officePoint.lat, officePoint.lng], { animate: false });
    }
  }, [officeLat, officeLng, employeeLat, employeeLng, radius, interactive]);

  if (!office) {
    return <p className="panel-desc">Koordinat kantor belum valid.</p>;
  }

  return (
    <div className="maps-layout">
      <div>
        <div className="map-caption">
          <strong>Peta titik &amp; jarak</strong>
          <span>{interactive ? 'Klik atau geser pin biru untuk menentukan kantor.' : 'Biru = kantor, oranye = lokasi Anda.'}</span>
        </div>
        <div ref={containerRef} className="office-map-canvas" />
      </div>
      <div>
        <div className="map-caption">
          <strong>Google Maps</strong>
          <a href={googleMapsLink(office.lat, office.lng)} target="_blank" rel="noreferrer">
            Buka di Google Maps
          </a>
        </div>
        <iframe
          className="google-map-frame"
          title="Google Maps titik kantor pusat"
          src={googleMapsEmbedUrl(office.lat, office.lng)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
}
