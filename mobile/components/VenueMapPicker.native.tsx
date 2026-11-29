import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native'
import MapView, { Marker, UrlTile, type Region } from 'react-native-maps'
import { SafeAreaView } from 'react-native-safe-area-context'
import { geocodeAddress, mapsUrl, type GeoPoint } from '../lib/venue'
import { type as typography } from '../lib/typography'
import { AppButton } from './ui/AppButton'
import { ScreenHeader } from './ui/ScreenHeader'

interface VenueMapPickerProps {
  visible: boolean
  venueName: string
  address: string
  street?: string
  city?: string
  state?: string
  initial?: { latitude: number; longitude: number } | null
  onClose: () => void
  onConfirm: (point: GeoPoint) => void
}

function savedPoint(
  initial?: { latitude: number; longitude: number } | null,
): { latitude: number; longitude: number } | null {
  const latitude = Number(initial?.latitude)
  const longitude = Number(initial?.longitude)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  return { latitude, longitude }
}

function regionFor(
  point: { latitude: number; longitude: number },
  delta = 0.01,
): Region {
  return {
    latitude: point.latitude,
    longitude: point.longitude,
    latitudeDelta: delta,
    longitudeDelta: delta,
  }
}

/** Vista de México para que el mapa pinte aunque la dirección aún no se encuentre. */
const FALLBACK_REGION: Region = {
  latitude: 23.6345,
  longitude: -102.5528,
  latitudeDelta: 14,
  longitudeDelta: 14,
}

export function VenueMapPicker({
  visible,
  venueName,
  address,
  street,
  city,
  state,
  initial,
  onClose,
  onConfirm,
}: VenueMapPickerProps) {
  const mapRef = useRef<MapView>(null)
  const starting = savedPoint(initial)
  const [mapReady, setMapReady] = useState(false)
  const [mapHeight, setMapHeight] = useState(280)
  const [point, setPoint] = useState<GeoPoint | null>(starting)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [region, setRegion] = useState<Region>(
    starting ? regionFor(starting) : FALLBACK_REGION,
  )

  useEffect(() => {
    if (!visible) {
      setMapReady(false)
      return
    }
    const saved = savedPoint(initial)
    if (saved) {
      const next = regionFor(saved)
      setPoint(saved)
      setRegion(next)
      setError(null)
      setLoading(false)
      return
    }

    let cancelled = false

    async function locate() {
      const query = [venueName, address].filter((part) => part.trim()).join(', ')
      if (!query) {
        setRegion(FALLBACK_REGION)
        setError('Escribe calle, ciudad o estado. También puedes tocar el mapa.')
        setPoint(null)
        setLoading(false)
        return
      }

      setRegion(FALLBACK_REGION)
      setLoading(true)
      setError(null)
      try {
        const found = await geocodeAddress(query, {
          venueName,
          address,
          street,
          city,
          state,
        })
        if (cancelled) return
        if (!found) {
          setError('No encontramos esa dirección. Toca el mapa para marcar el punto.')
          setPoint(null)
          return
        }
        const next = regionFor(found, found.approximate ? 0.04 : 0.01)
        setPoint(found)
        setRegion(next)
        mapRef.current?.animateToRegion(next, 300)
        if (found.approximate) {
          setError(
            `Ubicación aproximada${found.label ? ` (${found.label.split(',').slice(0, 2).join(',').trim()})` : ''}. Arrastra el pin al punto exacto.`,
          )
        }
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'No se pudo buscar la dirección',
          )
          setPoint(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void locate()
    return () => {
      cancelled = true
    }
  }, [visible, venueName, address, street, city, state, initial?.latitude, initial?.longitude])

  useEffect(() => {
    if (!visible || !mapReady) return
    mapRef.current?.animateToRegion(region, 300)
  }, [visible, mapReady, region])

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => setMapReady(true)}
    >
      <SafeAreaView className="flex-1 bg-paper">
        <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 8 }}>
          <ScreenHeader
            title="Ubicar en el mapa"
            eyebrow="Lugar"
            subtitle="Toca el mapa o arrastra el pin hasta la entrada."
            onBack={onClose}
          />

          <Text style={[typography.caption, { marginBottom: 8 }]}>
            {[venueName, address].filter((part) => part.trim()).join(' · ') ||
              'Sin dirección escrita'}
          </Text>

          <View
            onLayout={(event) => {
              const next = Math.round(event.nativeEvent.layout.height)
              if (next > 0) setMapHeight(next)
            }}
            style={{
              flex: 1,
              minHeight: 280,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: '#e6e2f2',
              backgroundColor: '#eef0f7',
            }}
          >
            {mapReady ? (
              <MapView
                ref={mapRef}
                style={{ width: '100%', height: mapHeight }}
                initialRegion={region}
                onMapReady={() => {
                  mapRef.current?.animateToRegion(region, 1)
                }}
                onPress={(event) => {
                  const { latitude, longitude } = event.nativeEvent.coordinate
                  setPoint({ latitude, longitude })
                  setError(null)
                }}
              >
                <UrlTile
                  urlTemplate="https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png"
                  maximumZ={19}
                  tileSize={256}
                />
                {point ? (
                  <Marker
                    coordinate={{
                      latitude: point.latitude,
                      longitude: point.longitude,
                    }}
                    draggable
                    onDragEnd={(event) => {
                      const { latitude, longitude } = event.nativeEvent.coordinate
                      setPoint({ latitude, longitude })
                      setError(null)
                    }}
                    title={venueName || 'Evento'}
                    description={address || undefined}
                  />
                ) : null}
              </MapView>
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator color="#4334d6" />
                <Text style={[typography.body, { marginTop: 10 }]}>Abriendo mapa…</Text>
              </View>
            )}
            {loading && mapReady ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 12,
                  alignSelf: 'center',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: '#ffffff',
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <ActivityIndicator color="#4334d6" size="small" />
                <Text style={typography.caption}>Buscando dirección…</Text>
              </View>
            ) : null}
          </View>

          {error ? (
            <Text className="mt-3 text-sm text-amber-800">{error}</Text>
          ) : (
            <Text style={[typography.caption, { marginTop: 10 }]}>
              Arrastra el pin o toca el mapa para moverlo.
            </Text>
          )}

          {point ? (
            <Pressable
              className="mt-3"
              onPress={() =>
                void Linking.openURL(
                  mapsUrl({
                    latitude: point.latitude,
                    longitude: point.longitude,
                    venueName,
                    location: address,
                  }),
                )
              }
            >
              <Text style={[typography.label, { textAlign: 'center' }]}>
                Vista previa en Google Maps
              </Text>
            </Pressable>
          ) : null}

          <AppButton
            className="mt-4"
            label="Confirmar ubicación"
            disabled={!point || loading}
            onPress={() => {
              if (point) onConfirm(point)
            }}
          />
          <AppButton className="mt-2" label="Cancelar" variant="ghost" onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  )
}
