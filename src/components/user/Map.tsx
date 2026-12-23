// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Copyright 2020-2026 grommunio GmbH

import { useEffect, useState } from 'react';
import { makeStyles } from 'tss-react/mui';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { LatLngTuple } from 'leaflet';

const useStyles = makeStyles()(() => ({
  root: {
    marginTop: 8,
    marginRight: 8,
    height: 128,
  },
}));

type MapResult = {
  address: string;
  coords: LatLngTuple;
};

const lookupCache = new Map<string, MapResult>();
let lastRequest = 0;

function AddressMap({ address = "" }: { address: string }) {
  const { classes } = useStyles();
  const [result, setResult] = useState<MapResult | null>(null);

  useEffect(() => {
    const query = address.trim();
    setResult(null);

    if (!query) return;

    const cached = lookupCache.get(query);
    if (cached) {
      setResult(cached);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        lastRequest = Date.now();

        const response = await fetch(
          "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" +
          encodeURIComponent(query),
          { signal: controller.signal }
        );

        if (!response.ok) return;

        const data = await response.json();

        if (controller.signal.aborted || !Array.isArray(data) || !data.length) {
          return;
        }

        if (data[0].lat == null || data[0].lon == null ||
            data[0].lat === "" || data[0].lon === "") {
          return;
        }

        const lat = Number(data[0].lat);
        const lon = Number(data[0].lon);

        if (!Number.isFinite(lat) || !Number.isFinite(lon) ||
            Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          return;
        }

        const resolved: MapResult = {
          address: query,
          coords: [lat, lon],
        };

        if (lookupCache.size >= 256) {
          const oldest = lookupCache.keys().next().value;
          if (oldest !== undefined) lookupCache.delete(oldest);
        }

        lookupCache.set(query, resolved);
        setResult(resolved);
      } catch {
        // Failed or cancelled lookups must not display stale coordinates.
      } finally {
        clearTimeout(timeout);
      }
    }, Math.max(1000, 1000 - (Date.now() - lastRequest)));

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [address]);

  if (!result || result.address !== address.trim()) return null;

  return (
    <MapContainer
      key={result.address}
      center={result.coords}
      zoom={9}
      className={classes.root}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url='https://tile.openstreetmap.org/{z}/{x}/{y}.png'
        referrerPolicy='strict-origin-when-cross-origin'
        className='map-tiles'
      />
      <Marker
        position={result.coords}
        riseOnHover
        zIndexOffset={1000}
      />
    </MapContainer>
  );
}

export default AddressMap;
