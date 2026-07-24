/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef, useState, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import * as turf from "@turf/turf";
import { notification } from "@/shared/hooks/global";
import useDigitalMap from "@/features/digitalMap/hook/useDigitalMap";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_API_KEY || "";

export interface Coordinate {
  lng: number;
  lat: number;
}

export interface OverlapResult {
  id: string;
  name: string;
  overlapArea: number;
  overlapPolygon: GeoJSON.Feature | null;
}

export interface AreaData {
  sqMeters: number;
  hectares: number;
  sqKilometers: number;
}

export const useMapPolygon = () => {
  const { dataDigitalMapArea, getDataDigitalMapArea, loading } =
    useDigitalMap();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  const [coordinates, setCoordinates] = useState<Coordinate[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [overlaps, setOverlaps] = useState<OverlapResult[]>([]);
  const [areaData, setAreaData] = useState<AreaData | null>(null);
  const [inputPolygon, setInputPolygon] = useState<string>("");

  // Calculate area from coordinates
  const calculateArea = useCallback((coords: Coordinate[]): AreaData | null => {
    if (coords.length < 3) return null;

    try {
      const polygonCoords = [
        ...coords.map((c) => [c.lng, c.lat] as [number, number]),
        [coords[0].lng, coords[0].lat] as [number, number],
      ];
      const polygon = turf.polygon([polygonCoords]);
      const sqMeters = turf.area(polygon);

      return {
        sqMeters,
        hectares: sqMeters / 10_000,
        sqKilometers: sqMeters / 1_000_000,
      };
    } catch {
      return null;
    }
  }, []);

  // Check overlaps with VIENTIANE_MAKER
  const checkOverlaps = useCallback(
    (coords: Coordinate[]): OverlapResult[] => {
      if (coords.length < 3) return [];

      const userPolygonCoords = [
        ...coords.map((c) => [c.lng, c.lat] as [number, number]),
        [coords[0].lng, coords[0].lat] as [number, number],
      ];

      try {
        const userPolygon = turf.polygon([userPolygonCoords]);
        const results: OverlapResult[] = [];

        for (const area of dataDigitalMapArea) {
          const areaPolygonCoords = [
            ...area.coordinates.map((c) => [c[1], c[0]] as [number, number]),
            [area.coordinates[0][1], area.coordinates[0][0]] as [
              number,
              number,
            ],
          ];

          const areaPolygon = turf.polygon([areaPolygonCoords]);
          const intersection = turf.intersect(
            turf.featureCollection([userPolygon, areaPolygon]),
          );

          if (intersection) {
            const overlapAreaSqm = turf.area(intersection);
            results.push({
              id: area.id.toString(),
              name: area.name,
              overlapArea: overlapAreaSqm,
              overlapPolygon: intersection,
            });
          }
        }

        return results;
      } catch {
        return [];
      }
    },
    [dataDigitalMapArea],
  );

  // Update polygon on map
  const updatePolygon = useCallback((coords: Coordinate[]) => {
    if (!map.current) return;

    const polygonSource = map.current.getSource(
      "user-polygon",
    ) as mapboxgl.GeoJSONSource;
    const lineSource = map.current.getSource(
      "drawing-line",
    ) as mapboxgl.GeoJSONSource;

    if (!polygonSource || !lineSource) return;

    const lineCoords = coords.map((c) => [c.lng, c.lat]);

    lineSource.setData({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates: lineCoords },
    });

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

  // Draw reference areas after save
  const drawReferenceAreas = useCallback(
    (overlapResults: OverlapResult[]) => {
      if (!map.current) return;

      // Clear existing if any
      if (map.current.getLayer("reference-fill")) {
        map.current.removeLayer("reference-fill");
      }
      if (map.current.getLayer("reference-outline")) {
        map.current.removeLayer("reference-outline");
      }
      if (map.current.getSource("reference-areas")) {
        map.current.removeSource("reference-areas");
      }

      // Only show overlapping areas
      const overlappingIds = new Set(overlapResults.map((o) => o.id));
      const overlappingAreas = dataDigitalMapArea.filter((a) =>
        overlappingIds.has(a.id.toString()),
      );

      if (overlappingAreas.length === 0) return;

      const features = overlappingAreas.map((area) => {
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
        data: turf.featureCollection(features),
      });

      map.current.addLayer({
        id: "reference-fill",
        type: "fill",
        source: "reference-areas",
        paint: {
          "fill-color": [
            "case",
            ["get", "is_own_company"],
            "#28DF99",
            "#FCD34D",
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
            "#1FAB89",
            "#F59E0B",
          ],
        },
      });
    },
    [dataDigitalMapArea],
  );

  // Draw overlap layers
  const drawOverlapLayers = useCallback((overlapResults: OverlapResult[]) => {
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

    if (overlapResults.length === 0) return;

    const overlapFeatures = overlapResults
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
  }, []);

  // Add marker
  const addMarker = useCallback(
    (coord: Coordinate, index: number) => {
      if (!map.current) return;

      const el = document.createElement("div");
      el.style.cssText = `
      width: 16px;
      height: 16px;
      background-color: #4F46E5;
      border: 2px solid white;
      border-radius: 50%;
      cursor: pointer;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    `;

      const marker = new mapboxgl.Marker({ element: el, draggable: true })
        .setLngLat([coord.lng, coord.lat])
        .addTo(map.current);

      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        setCoordinates((prev) => {
          const newCoords = [...prev];
          newCoords[index] = { lng: lngLat.lng, lat: lngLat.lat };
          updatePolygon(newCoords);
          return newCoords;
        });
      });

      markersRef.current.push(marker);
    },
    [updatePolygon],
  );

  // Clear markers
  const clearMarkers = useCallback(() => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
  }, []);

  // Clear all layers
  const clearAllLayers = useCallback(() => {
    if (!map.current) return;

    [
      "reference-fill",
      "reference-outline",
      "overlap-fill",
      "overlap-outline",
    ].forEach((layer) => {
      if (map.current?.getLayer(layer)) map.current.removeLayer(layer);
    });
    ["reference-areas", "overlaps"].forEach((source) => {
      if (map.current?.getSource(source)) map.current.removeSource(source);
    });
  }, []);

  // Initialize map
  useEffect(() => {
    getDataDigitalMapArea();
    if (!mapContainer.current || map.current) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [102.6265615, 17.9637419],
      zoom: 13,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

    map.current.on("load", () => {
      map.current?.addSource("user-polygon", {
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
        source: "user-polygon",
        paint: { "fill-color": "#4F46E5", "fill-opacity": 0.3 },
      });

      map.current?.addLayer({
        id: "polygon-outline",
        type: "line",
        source: "user-polygon",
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
    });

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Handle map click
  useEffect(() => {
    if (!map.current) return;

    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      if (!isDrawing) return;

      const newCoord: Coordinate = { lng: e.lngLat.lng, lat: e.lngLat.lat };

      setCoordinates((prev) => {
        const newCoords = [...prev, newCoord];
        updatePolygon(newCoords);
        addMarker(newCoord, newCoords.length - 1);
        return newCoords;
      });
    };

    map.current.on("click", handleClick);
    return () => {
      map.current?.off("click", handleClick);
    };
  }, [isDrawing, updatePolygon, addMarker]);

  // Handlers
  const handleStartDrawing = () => {
    setIsDrawing(true);
    setIsSaved(false);
    setOverlaps([]);
    setAreaData(null);
    clearAllLayers();
  };

  const handleStopDrawing = () => {
    setIsDrawing(false);
  };

  const handleSave = () => {
    if (coordinates.length < 3) return;

    const area = calculateArea(coordinates);
    const overlapResults = checkOverlaps(coordinates);

    setAreaData(area);
    setOverlaps(overlapResults);
    setIsSaved(true);

    // Draw overlapping reference areas and overlap sections
    drawReferenceAreas(overlapResults);
    drawOverlapLayers(overlapResults);
  };

  const handleUndo = () => {
    if (coordinates.length === 0) return;

    const lastMarker = markersRef.current.pop();
    lastMarker?.remove();

    setCoordinates((prev) => {
      const newCoords = prev.slice(0, -1);
      updatePolygon(newCoords);
      return newCoords;
    });
  };

  const handleClear = () => {
    clearMarkers();
    clearAllLayers();
    setCoordinates([]);
    setOverlaps([]);
    setAreaData(null);
    setIsSaved(false);
    updatePolygon([]);
  };

  // handle polygon input
  const handlePolygonInput = () => {
    try {
      const data = inputPolygon.replaceAll(" ", "");
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length >= 3) {
        const isValid = parsed.every(
          (c) =>
            Array.isArray(c) &&
            c.length >= 2 &&
            !Number.isNaN(Number(c[0])) &&
            !Number.isNaN(Number(c[1])),
        );

        if (isValid) {
          const newCoords = parsed.map((c) => ({
            lat: Number.parseFloat(c[0]),
            lng: Number.parseFloat(c[1]),
          }));

          // Clear existing markers and add new ones
          clearMarkers();
          setCoordinates(newCoords);
          newCoords.forEach((coord, index) => {
            addMarker(coord, index);
          });
          updatePolygon(newCoords);

          // Fly to the new polygon
          if (newCoords.length > 0 && map.current) {
            const bounds = new mapboxgl.LngLatBounds();
            newCoords.forEach((coord) => {
              bounds.extend([coord.lng, coord.lat]);
            });
            map.current.fitBounds(bounds, { padding: 50 });
          }

          notification("success", "ອັບເດດ Polygon ສຳເລັດ", null);
        } else {
          notification("error", "ຮູບແບບຂໍ້ມູນບໍ່ຖືກຕ້ອງ ກະລຸນາກວດສອບຄືນ", null);
        }
      } else {
        notification(
          "error",
          "ຂໍ້ມູນຕ້ອງເປັນ [[lat, lng], [lat, lng], ...] ແລະ ມີຢ່າງໜ້ອຍ 3 ຈຸດ",
          null,
        );
      }
    } catch (error) {
      console.log(error);
      notification("error", "ຮູບແບບຂໍ້ມູນບໍ່ຖືກຕ້ອງ ກະລຸນາກວດສອບຄືນ", null);
    }
  };

  // Auto-resize map
  useEffect(() => {
    if (!mapContainer.current) return;

    const resizeObserver = new ResizeObserver(() => {
      setTimeout(() => map.current?.resize(), 100);
    });

    resizeObserver.observe(mapContainer.current);
    return () => resizeObserver.disconnect();
  }, []);

  return {
    dataDigitalMapArea,
    getDataDigitalMapArea,
    loading,
    mapContainer,
    coordinates,
    isDrawing,
    isSaved,
    overlaps,
    areaData,
    inputPolygon,
    setInputPolygon,
    handleStartDrawing,
    handleStopDrawing,
    handleSave,
    handleUndo,
    handleClear,

    handlePolygonInput,
  };
};
