import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import mapboxgl from "mapbox-gl";
import * as turf from "@turf/turf";
import { DigitalMap } from "../types/digitalMap";

// Set Mapbox access token
mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_API_KEY || "";

export interface PolygonCoordinate {
  lng: number;
  lat: number;
}

export interface OverlapData {
  id: number | string;
  name: string;
  overlapArea: number;
  overlapPolygon: GeoJSON.Feature | null;
}

export interface AreaData {
  sqMeters: number;
  sqKilometers: number;
  hectares: number;
  rai: number;
  ngan: number;
  talangwa: number;
  totalTalangwa: number;
}

interface UseDigitalMapAreaProps {
  initialCoordinates?: PolygonCoordinate[];
  onCoordinatesChange?: (coordinates: PolygonCoordinate[]) => void;
  center?: [number, number];
  zoom?: number;
  readOnly?: boolean;
  dataDigitalMapArea: DigitalMap[];
}

export const useDigitalMapArea = ({
  initialCoordinates = [],
  onCoordinatesChange,
  center = [102.6265615, 17.9637419],
  zoom = 13,
  readOnly = false,
  dataDigitalMapArea,
}: UseDigitalMapAreaProps) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  const [coordinates, setCoordinates] =
    useState<PolygonCoordinate[]>(initialCoordinates);
  const [isDrawing, setIsDrawing] = useState(false);
  const [overlaps, setOverlaps] = useState<OverlapData[]>([]);

  // Calculate polygon area using Turf.js
  const areaData = useMemo<AreaData | null>(() => {
    if (coordinates.length < 3) {
      return null;
    }

    const polygonCoords = [
      ...coordinates.map((c) => [c.lng, c.lat] as [number, number]),
      [coordinates[0].lng, coordinates[0].lat] as [number, number],
    ];

    try {
      const polygon = turf.polygon([polygonCoords]);
      const areaInSqMeters = turf.area(polygon);

      const sqMeters = areaInSqMeters;
      const sqKilometers = areaInSqMeters / 1_000_000;
      const hectares = areaInSqMeters / 10_000;

      const totalTalangwa = areaInSqMeters / 4;
      const rai = Math.floor(totalTalangwa / 400);
      const remainingAfterRai = totalTalangwa % 400;
      const ngan = Math.floor(remainingAfterRai / 100);
      const talangwa = remainingAfterRai % 100;

      return {
        sqMeters,
        sqKilometers,
        hectares,
        rai,
        ngan,
        talangwa,
        totalTalangwa,
      };
    } catch {
      return null;
    }
  }, [coordinates]);

  // Update polygon on map
  const updatePolygon = useCallback((coords: PolygonCoordinate[]) => {
    if (!map.current) return;

    const polygonSource = map.current.getSource(
      "polygon",
    ) as mapboxgl.GeoJSONSource;
    const lineSource = map.current.getSource(
      "drawing-line",
    ) as mapboxgl.GeoJSONSource;

    if (!polygonSource) return;

    const lineCoords = coords.map((c) => [c.lng, c.lat]);

    if (lineSource) {
      lineSource.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: lineCoords },
      });
    }

    if (coords.length >= 3) {
      const polygonCoords = [
        ...coords.map((c) => [c.lng, c.lat]),
        [coords[0].lng, coords[0].lat],
      ];

      polygonSource.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [polygonCoords] },
      });
    } else {
      polygonSource.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [[]] },
      });
    }
  }, []);

  // Add a single marker
  const addMarker = useCallback(
    (coord: PolygonCoordinate, index: number) => {
      if (!map.current || readOnly) return;

      const el = document.createElement("div");
      el.className = "polygon-marker";
      el.style.cssText = `
        width: 16px;
        height: 16px;
        background-color: #4F46E5;
        border: 2px solid white;
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      `;

      const marker = new mapboxgl.Marker({ element: el, draggable: !readOnly })
        .setLngLat([coord.lng, coord.lat])
        .addTo(map.current);

      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        setCoordinates((prev) => {
          const newCoords = [...prev];
          newCoords[index] = { lng: lngLat.lng, lat: lngLat.lat };
          updatePolygon(newCoords);
          onCoordinatesChange?.(newCoords);
          return newCoords;
        });
      });

      markersRef.current.push(marker);
    },
    [readOnly, updatePolygon, onCoordinatesChange],
  );

  // Add multiple markers
  const addMarkers = useCallback(
    (coords: PolygonCoordinate[]) => {
      for (let i = 0; i < coords.length; i++) {
        addMarker(coords[i], i);
      }
    },
    [addMarker],
  );

  // Clear all markers
  const clearMarkers = useCallback(() => {
    for (const marker of markersRef.current) {
      marker.remove();
    }
    markersRef.current = [];
  }, []);

  // Clear overlap layers from map
  const clearOverlapLayers = useCallback(() => {
    if (!map.current) return;

    if (map.current.getLayer("overlap-fill")) {
      map.current.removeLayer("overlap-fill");
    }
    if (map.current.getLayer("overlap-outline")) {
      map.current.removeLayer("overlap-outline");
    }
    if (map.current.getSource("overlaps")) {
      map.current.removeSource("overlaps");
    }
  }, []);

  // Clear reference layers from map
  const clearReferenceLayers = useCallback(() => {
    if (!map.current) return;

    if (map.current.getLayer("reference-fill")) {
      map.current.removeLayer("reference-fill");
    }
    if (map.current.getLayer("reference-outline")) {
      map.current.removeLayer("reference-outline");
    }
    if (map.current.getSource("reference-areas")) {
      map.current.removeSource("reference-areas");
    }
  }, []);

  // Draw reference areas on map
  const drawReferenceAreas = useCallback(() => {
    if (
      !map.current ||
      !dataDigitalMapArea ||
      dataDigitalMapArea.length === 0
    ) {
      clearReferenceLayers();
      return;
    }

    clearReferenceLayers();

    const referenceFeatures = dataDigitalMapArea.map((area) => {
      const coords = [
        ...area.coordinates.map((c) => [c[1], c[0]] as [number, number]),
        [area.coordinates[0][1], area.coordinates[0][0]] as [number, number],
      ];
      return turf.polygon([coords], {
        name: area.name,
        id: area.id,
        is_own_company: area.is_own_company,
      });
    });

    map.current.addSource("reference-areas", {
      type: "geojson",
      data: turf.featureCollection(referenceFeatures),
    });

    map.current.addLayer({
      id: "reference-fill",
      type: "fill",
      source: "reference-areas",
      paint: {
        "fill-color": [
          "case",
          ["get", "is_own_company"],
          "#28DF99", // Green for own company
          "#FCD34D", // Yellow for others
        ],
        "fill-opacity": 0.3,
      },
    });

    map.current.addLayer({
      id: "reference-outline",
      type: "line",
      source: "reference-areas",
      paint: {
        "line-color": [
          "case",
          ["get", "is_own_company"],
          "#1FAB89", // Darker Green
          "#F59E0B", // Darker Yellow
        ],
        "line-width": 1,
      },
    });
  }, [clearReferenceLayers, dataDigitalMapArea]);

  // Draw overlap layers on map
  const drawOverlapLayers = useCallback(
    (newOverlaps: OverlapData[]) => {
      if (!map.current || newOverlaps.length === 0) return;

      clearOverlapLayers();

      const overlapFeatures = newOverlaps
        .filter((o) => o.overlapPolygon)
        .map((o) => o.overlapPolygon as GeoJSON.Feature);

      map.current.addSource("overlaps", {
        type: "geojson",
        data: turf.featureCollection(overlapFeatures),
      });

      map.current.addLayer({
        id: "overlap-fill",
        type: "fill",
        source: "overlaps",
        paint: { "fill-color": "#EF4444", "fill-opacity": 0.5 },
      });

      map.current.addLayer({
        id: "overlap-outline",
        type: "line",
        source: "overlaps",
        paint: { "line-color": "#DC2626", "line-width": 2 },
      });
    },
    [clearOverlapLayers],
  );

  // Check for overlaps with reference areas
  const checkOverlaps = useCallback(() => {
    if (coordinates.length < 3) return;

    const userPolygonCoords = [
      ...coordinates.map((c) => [c?.lng, c?.lat] as [number, number]),
      [coordinates[0]?.lng, coordinates[0]?.lat] as [number, number],
    ];

    try {
      const userPolygon = turf.polygon([userPolygonCoords]);
      const newOverlaps: OverlapData[] = [];

      for (const area of dataDigitalMapArea) {
        const areaPolygonCoords = [
          ...area.coordinates.map((c) => [c[1], c[0]] as [number, number]),
          [area.coordinates[0][1], area.coordinates[0][0]] as [number, number],
        ];

        const areaPolygon = turf.polygon([areaPolygonCoords]);
        const intersection = turf.intersect(
          turf.featureCollection([userPolygon, areaPolygon]),
        );

        if (intersection) {
          const overlapAreaSqm = turf.area(intersection);
          newOverlaps.push({
            id: area.id,
            name: area.name,
            overlapArea: overlapAreaSqm,
            overlapPolygon: intersection,
          });
        }
      }

      setOverlaps(newOverlaps);
      drawOverlapLayers(newOverlaps);
    } catch (error) {
      console.error("Error checking overlaps:", error);
    }
  }, [coordinates, drawOverlapLayers, dataDigitalMapArea]);

  // Sync coordinates when initialCoordinates changes
  useEffect(() => {
    if (initialCoordinates.length > 0) {
      setCoordinates(initialCoordinates);
      clearMarkers();
      if (map.current?.loaded()) {
        updatePolygon(initialCoordinates);
        addMarkers(initialCoordinates);
        const sumLng = initialCoordinates.reduce((acc, c) => acc + c.lng, 0);
        const sumLat = initialCoordinates.reduce((acc, c) => acc + c.lat, 0);
        const centerLng = sumLng / initialCoordinates.length;
        const centerLat = sumLat / initialCoordinates.length;
        map.current?.flyTo({ center: [centerLng, centerLat], zoom: 14 });
      }
    }
  }, [initialCoordinates, clearMarkers, updatePolygon, addMarkers]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: center,
      zoom: zoom,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

    map.current.on("load", () => {
      map.current?.addSource("polygon", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "Polygon", coordinates: [[]] },
        },
      });

      map.current?.addSource("drawing-line", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [] },
        },
      });

      map.current?.addLayer({
        id: "polygon-fill",
        type: "fill",
        source: "polygon",
        paint: { "fill-color": "#4F46E5", "fill-opacity": 0.3 },
      });

      map.current?.addLayer({
        id: "polygon-outline",
        type: "line",
        source: "polygon",
        paint: { "line-color": "#4F46E5", "line-width": 2 },
      });

      map.current?.addLayer({
        id: "drawing-line",
        type: "line",
        source: "drawing-line",
        paint: {
          "line-color": "#4F46E5",
          "line-width": 2,
          "line-dasharray": [2, 2],
        },
      });

      if (initialCoordinates.length > 0) {
        updatePolygon(initialCoordinates);
        addMarkers(initialCoordinates);
      }

      // Draw reference areas immediately on load
      drawReferenceAreas();
    });

    return () => {
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-resize map
  useEffect(() => {
    if (!mapContainer.current) return;

    const resizeObserver = new ResizeObserver(() => {
      setTimeout(() => map.current?.resize(), 100);
    });

    resizeObserver.observe(mapContainer.current);
    return () => resizeObserver.disconnect();
  }, []);

  // Handle map click for adding points
  useEffect(() => {
    if (!map.current || readOnly) return;

    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      if (!isDrawing) return;

      const newCoord: PolygonCoordinate = {
        lng: e.lngLat.lng,
        lat: e.lngLat.lat,
      };

      setCoordinates((prev) => {
        const newCoords = [...prev, newCoord];
        updatePolygon(newCoords);
        addMarker(newCoord, newCoords.length - 1);
        onCoordinatesChange?.(newCoords);
        return newCoords;
      });
    };

    map.current.on("click", handleClick);
    return () => {
      map.current?.off("click", handleClick);
    };
  }, [isDrawing, readOnly, onCoordinatesChange, addMarker, updatePolygon]);

  // Action handlers
  const handleStartDrawing = useCallback(() => {
    setOverlaps([]);
    clearOverlapLayers();
    setIsDrawing(true);
  }, [clearOverlapLayers]);

  const handleStopDrawing = useCallback(() => {
    setIsDrawing(false);
    checkOverlaps();
  }, [checkOverlaps]);

  const handleUndo = useCallback(() => {
    if (coordinates.length === 0) return;

    const lastMarker = markersRef.current.pop();
    lastMarker?.remove();

    setCoordinates((prev) => {
      const newCoords = prev.slice(0, -1);
      updatePolygon(newCoords);
      onCoordinatesChange?.(newCoords);
      return newCoords;
    });
  }, [coordinates.length, updatePolygon, onCoordinatesChange]);

  const handleClear = useCallback(() => {
    clearMarkers();
    setCoordinates([]);
    updatePolygon([]);
    onCoordinatesChange?.([]);
  }, [clearMarkers, updatePolygon, onCoordinatesChange]);

  // Update reference areas and handle initial zoom
  useEffect(() => {
    if (!map.current?.loaded()) return;

    drawReferenceAreas();

    // If we have data but no active drawing, zoom to the first own company polygon
    if (initialCoordinates.length === 0 && dataDigitalMapArea.length > 0) {
      const ownCompany = dataDigitalMapArea.find((a) => a.is_own_company);
      if (ownCompany && ownCompany.coordinates.length > 0) {
        const sumLat = ownCompany.coordinates.reduce((acc, c) => acc + c[0], 0);
        const sumLng = ownCompany.coordinates.reduce((acc, c) => acc + c[1], 0);
        const centerLat = sumLat / ownCompany.coordinates.length;
        const centerLng = sumLng / ownCompany.coordinates.length;
        map.current?.flyTo({ center: [centerLng, centerLat], zoom: 15 });
      } else if (dataDigitalMapArea.length > 0) {
        // Fallback to first polygon if no own company found
        const firstArea = dataDigitalMapArea[0];
        if (firstArea.coordinates.length > 0) {
          const sumLat = firstArea.coordinates.reduce(
            (acc, c) => acc + c[0],
            0,
          );
          const sumLng = firstArea.coordinates.reduce(
            (acc, c) => acc + c[1],
            0,
          );
          const centerLat = sumLat / firstArea.coordinates.length;
          const centerLng = sumLng / firstArea.coordinates.length;
          map.current?.flyTo({ center: [centerLng, centerLat], zoom: 14 });
        }
      }
    }
  }, [dataDigitalMapArea, drawReferenceAreas, initialCoordinates.length]);

  return {
    // Refs
    mapContainer,
    map,

    // State
    coordinates,
    isDrawing,
    overlaps,
    areaData,

    // Actions
    handleStartDrawing,
    handleStopDrawing,
    handleUndo,
    handleClear,
  };
};
