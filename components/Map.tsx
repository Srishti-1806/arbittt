'use client'

import React, { useEffect, useRef } from 'react'
import leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'

interface Props {
  location: { lat: number; lng: number } | null
  clinics: any[]
}

const Map: React.FC<Props> = ({ location, clinics }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<leaflet.Map | null>(null)
  const clinicLayerRef = useRef<leaflet.LayerGroup | null>(null)

  // Initialize or recenter map when location becomes available
  useEffect(() => {
    if (!containerRef.current || !location) return

    if (!mapRef.current) {
      mapRef.current = leaflet.map(containerRef.current, {
        center: [location.lat, location.lng],
        zoom: 13,
        zoomControl: true,
        markerZoomAnimation: true,
      })

      leaflet
        .tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        .addTo(mapRef.current)

      leaflet.marker([location.lat, location.lng]).addTo(mapRef.current).bindPopup('You').openPopup()

      clinicLayerRef.current = leaflet.layerGroup().addTo(mapRef.current)
    } else {
      mapRef.current.setView([location.lat, location.lng], 13)
    }

    return () => {
      // cleanup on unmount
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
        clinicLayerRef.current = null
      }
    }
  }, [location])

  // Update clinic markers when clinics change
  useEffect(() => {
    if (!mapRef.current || !clinicLayerRef.current) return

    clinicLayerRef.current.clearLayers()

    clinics
      .filter((clinic) => (clinic.lat ?? clinic.center?.lat) !== undefined && (clinic.lon ?? clinic.center?.lon) !== undefined)
      .forEach((clinic) => {
        const lat = clinic.lat ?? clinic.center?.lat
        const lon = clinic.lon ?? clinic.center?.lon
        const name = clinic.tags?.name ?? 'Unnamed Clinic'
        const addr = clinic.tags?.['addr:full'] ?? 'No address'

        leaflet.marker([lat, lon]).addTo(clinicLayerRef.current!).bindPopup(`<b>${name}</b><br>${addr}`)
      })
  }, [clinics])

  return (
    <div
      ref={containerRef}
      id="map"
      style={{
        height: '600px',
        width: '100%',
      }}
    />
  )
}

export default Map
