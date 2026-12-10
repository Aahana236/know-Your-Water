import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import {
  CleanedStationData,
  IdwGridData,
  ProcessedDataset,
} from '../types/water';
import { getHpiHeatmapColor, generateIdwGrid } from '../core/idwEngine';
import { HPI_COLORS } from '../core/standards';
import { Layers, Eye, EyeOff, ZoomIn, MapPin, Compass, ShieldCheck, AlertTriangle } from 'lucide-react';

interface WaterMapProps {
  dataset: ProcessedDataset | null;
  selectedCoordinates?: { lat: number; lon: number } | null;
  onSelectCoordinates?: (coords: { lat: number; lon: number }) => void;
  selectedStationId?: string;
  onSelectStation?: (station: CleanedStationData) => void;
  height?: string;
  interactive?: boolean;
}

export const WaterMap: React.FC<WaterMapProps> = ({
  dataset,
  selectedCoordinates,
  onSelectCoordinates,
  selectedStationId,
  onSelectStation,
  height = '520px',
  interactive = true,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatmapLayerRef = useRef<L.ImageOverlay | null>(null);
  const targetMarkerRef = useRef<L.Marker | null>(null);

  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.65);
  const [idwPower, setIdwPower] = useState(2);

  // Generate IDW Grid client-side when dataset or power changes
  const idwGrid: IdwGridData | null = useMemo(() => {
    if (!dataset || dataset.stations.length === 0) return null;
    return generateIdwGrid(dataset, 45, idwPower);
  }, [dataset, idwPower]);

  // Default Delhi center
  const defaultCenter: [number, number] = [28.65, 77.15];
  const defaultZoom = 11;

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: defaultCenter,
        zoom: defaultZoom,
        zoomControl: true,
        attributionControl: false,
      });

      // Add OpenStreetMap base tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      // Create layers
      markersLayerRef.current = L.layerGroup().addTo(map);

      // Handle map clicks for IDW querying
      if (interactive) {
        map.on('click', (e: L.LeafletMouseEvent) => {
          onSelectCoordinates?.({
            lat: e.latlng.lat,
            lon: e.latlng.lng,
          });
        });
      }

      mapInstanceRef.current = map;
    }

    return () => {
      // Don't destroy on every re-render, keep instance alive
    };
  }, []);

  // Update Map bounds when dataset is loaded
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (dataset && dataset.stations.length > 0) {
      const { minLat, maxLat, minLon, maxLon } = dataset.bounds;
      map.fitBounds(
        [
          [minLat - 0.03, minLon - 0.03],
          [maxLat + 0.03, maxLon + 0.03],
        ],
        { padding: [30, 30], maxZoom: 13 }
      );
    } else {
      map.setView(defaultCenter, defaultZoom);
    }
  }, [dataset]);

  // Render Heatmap overlay on canvas
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Remove existing heatmap
    if (heatmapLayerRef.current) {
      map.removeLayer(heatmapLayerRef.current);
      heatmapLayerRef.current = null;
    }

    if (!showHeatmap || !idwGrid || !dataset) return;

    try {
      // Create offscreen canvas to paint IDW interpolated surface
      const canvas = document.createElement('canvas');
      const width = idwGrid.lonCoords.length;
      const height = idwGrid.latCoords.length;

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const imgData = ctx.createImageData(width, height);
      const data = imgData.data;

      // Note: canvas y goes top-to-bottom, whereas latCoords goes south-to-north
      for (let r = 0; r < height; r++) {
        const latIdx = height - 1 - r; // invert latitude for canvas
        const row = idwGrid.hpiGrid[latIdx];

        for (let c = 0; c < width; c++) {
          const hpi = row[c];
          const colorStr = getHpiHeatmapColor(hpi, 1.0);

          // Extract rgba values
          const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          const pixelIndex = (r * width + c) * 4;

          if (match) {
            data[pixelIndex] = parseInt(match[1]); // R
            data[pixelIndex + 1] = parseInt(match[2]); // G
            data[pixelIndex + 2] = parseInt(match[3]); // B
            data[pixelIndex + 3] = Math.round(255 * heatmapOpacity); // A
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      // Create smoothed image overlay
      const dataUrl = canvas.toDataURL();
      const bounds = L.latLngBounds(
        [idwGrid.bounds.minLat, idwGrid.bounds.minLon],
        [idwGrid.bounds.maxLat, idwGrid.bounds.maxLon]
      );

      const overlay = L.imageOverlay(dataUrl, bounds, {
        opacity: heatmapOpacity,
        interactive: false,
      });

      overlay.addTo(map);
      heatmapLayerRef.current = overlay;
    } catch (err) {
      console.error('Heatmap generation error:', err);
    }
  }, [idwGrid, showHeatmap, heatmapOpacity, dataset]);

  // Render Station Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();

    if (!showMarkers || !dataset) return;

    dataset.stations.forEach((st) => {
      const isSelected = selectedStationId === st.id;
      const colorStyle = HPI_COLORS[st.classification] || HPI_COLORS['Excellent/Good'];

      // Custom HTML Pin icon
      const iconHtml = `
        <div class="custom-station-marker" style="
          width: ${isSelected ? '32px' : '24px'};
          height: ${isSelected ? '32px' : '24px'};
          background-color: ${colorStyle.primary};
          border: ${isSelected ? '3px solid #0f172a' : '2px solid #ffffff'};
        ">
          <span style="color: white; font-size: 10px; font-weight: 800;">
            ${st.hpi < 10 ? st.hpi.toFixed(1) : Math.round(st.hpi)}
          </span>
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: '',
        iconSize: [isSelected ? 32 : 24, isSelected ? 32 : 24],
        iconAnchor: [isSelected ? 16 : 12, isSelected ? 16 : 12],
      });

      const marker = L.marker([st.latitude, st.longitude], {
        icon: customIcon,
        title: st.location,
      });

      // Marker Tooltip
      marker.bindTooltip(
        `<strong>${st.location}</strong> (${st.block})<br/>HPI: ${st.hpi.toFixed(1)} (${st.classification})`,
        { direction: 'top', offset: [0, -12] }
      );

      // Detailed Popup
      const popupHtml = `
        <div style="font-family: inherit; width: 230px; padding: 12px;">
          <div style="font-size: 14px; font-weight: 800; color: #0f172a; line-height: 1.2;">
            ${st.location}
          </div>
          <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
            Zone: ${st.block}
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 10px; padding: 6px 8px; border-radius: 8px; background: ${colorStyle.bg}; border: 1px solid ${colorStyle.border};">
            <div>
              <div style="font-size: 9px; text-transform: uppercase; font-weight: 700; color: #64748b;">HPI Score</div>
              <div style="font-size: 18px; font-weight: 900; color: ${colorStyle.primary}; line-height: 1;">${st.hpi.toFixed(2)}</div>
            </div>
            <div style="font-size: 10px; font-weight: 700; color: ${colorStyle.text}; text-align: right;">
              ${st.classification}
            </div>
          </div>

          <div style="margin-top: 8px; font-size: 11px; color: #334155;">
            <strong>Dominant Contaminant:</strong> <span style="color: ${colorStyle.primary}; font-weight: 700;">${st.dominantMetalName} (${st.dominantMetal})</span>
          </div>

          <div style="margin-top: 6px; font-size: 10px; color: #64748b; font-family: monospace;">
            Coord: ${st.latitude.toFixed(4)}, ${st.longitude.toFixed(4)}
          </div>

          <div style="margin-top: 10px;">
            <button id="btn-select-${st.id}" style="width: 100%; padding: 6px 10px; background: #0284c7; color: white; border: none; border-radius: 6px; font-size: 11px; font-weight: 600; cursor: pointer;">
              Analyze This Station
            </button>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);

      marker.on('popupopen', () => {
        const btn = document.getElementById(`btn-select-${st.id}`);
        if (btn) {
          btn.onclick = () => {
            onSelectStation?.(st);
            onSelectCoordinates?.({
              lat: st.latitude,
              lon: st.longitude,
            });
            map.closePopup();
          };
        }
      });

      marker.on('click', () => {
        onSelectStation?.(st);
        onSelectCoordinates?.({
          lat: st.latitude,
          lon: st.longitude,
        });
      });

      markersLayer.addLayer(marker);
    });
  }, [dataset, showMarkers, selectedStationId]);

  // Update Target Query Pin when coordinates are clicked/searched
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (targetMarkerRef.current) {
      map.removeLayer(targetMarkerRef.current);
      targetMarkerRef.current = null;
    }

    if (selectedCoordinates) {
      const { lat, lon } = selectedCoordinates;

      const targetIcon = L.divIcon({
        html: `
          <div style="
            position: relative;
            width: 28px;
            height: 28px;
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <span style="
              position: absolute;
              width: 100%;
              height: 100%;
              border-radius: 50%;
              background: #0284c7;
              opacity: 0.35;
              animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
            "></span>
            <div style="
              width: 16px;
              height: 16px;
              border-radius: 50%;
              background: #0284c7;
              border: 3px solid #ffffff;
              box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);
            "></div>
          </div>
        `,
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const targetMarker = L.marker([lat, lon], {
        icon: targetIcon,
        zIndexOffset: 1200,
      }).addTo(map);

      targetMarkerRef.current = targetMarker;
    }
  }, [selectedCoordinates]);

  const handleResetZoom = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (dataset && dataset.stations.length > 0) {
      const { minLat, maxLat, minLon, maxLon } = dataset.bounds;
      map.fitBounds([
        [minLat - 0.03, minLon - 0.03],
        [maxLat + 0.03, maxLon + 0.03],
      ]);
    } else {
      map.setView(defaultCenter, defaultZoom);
    }
  };

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
      {/* Leaflet container */}
      <div
        ref={mapContainerRef}
        style={{ height, width: '100%' }}
        className="z-0"
      />

      {/* Floating Map Controls overlay */}
      <div className="absolute top-3 right-3 z-500 flex flex-col gap-2">
        <div className="bg-white/95 backdrop-blur-md p-2 rounded-xl border border-slate-200 shadow-md flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
          <button
            onClick={() => setShowHeatmap(!showHeatmap)}
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors text-left ${
              showHeatmap
                ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Toggle IDW Heatmap Layer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>IDW Heatmap</span>
            {showHeatmap ? (
              <Eye className="w-3 h-3 ml-auto text-cyan-600" />
            ) : (
              <EyeOff className="w-3 h-3 ml-auto text-slate-400" />
            )}
          </button>

          <button
            onClick={() => setShowMarkers(!showMarkers)}
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors text-left ${
              showMarkers
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Toggle Station Markers"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Stations</span>
            {showMarkers ? (
              <Eye className="w-3 h-3 ml-auto text-blue-600" />
            ) : (
              <EyeOff className="w-3 h-3 ml-auto text-slate-400" />
            )}
          </button>

          <button
            onClick={handleResetZoom}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors text-left"
            title="Fit to All Stations"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Fit Bounds</span>
          </button>

          {showHeatmap && (
            <div className="pt-2 border-t border-slate-200 px-1">
              <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                <span>Opacity</span>
                <span>{Math.round(heatmapOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="0.9"
                step="0.05"
                value={heatmapOpacity}
                onChange={(e) => setHeatmapOpacity(parseFloat(e.target.value))}
                className="w-full accent-cyan-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
              />
            </div>
          )}
        </div>
      </div>

      {/* Map Legend Overlay at bottom */}
      <div className="absolute bottom-3 left-3 z-500 bg-white/95 backdrop-blur-md p-3 rounded-xl border border-slate-200 shadow-md max-w-[280px]">
        <div className="text-xs font-bold text-slate-900 mb-1 flex items-center justify-between">
          <span>HPI Pollution Scale</span>
          {dataset && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 font-mono text-slate-600">
              {dataset.standard}
            </span>
          )}
        </div>

        {/* Continuous gradient strip */}
        <div
          className="h-2.5 rounded-full w-full mb-1.5 shadow-inner"
          style={{
            background:
              'linear-gradient(to right, #10b981 0%, #a3e635 35%, #f59e0b 65%, #ef4444 100%)',
          }}
        />

        <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-2">
          <span>0 (Safe)</span>
          <span>15</span>
          <span>30</span>
          <span>45+ (Poor)</span>
        </div>

        {/* Legend classifications */}
        <div className="grid grid-cols-3 gap-1 text-[10px] text-center font-bold">
          <span className="py-0.5 rounded bg-emerald-100 text-emerald-800">
            Good (&lt;15)
          </span>
          <span className="py-0.5 rounded bg-amber-100 text-amber-800">
            Moderate (15-30)
          </span>
          <span className="py-0.5 rounded bg-rose-100 text-rose-800">
            Poor (&gt;30)
          </span>
        </div>

        {interactive && (
          <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-400 text-center">
            Click anywhere on the map to estimate HPI using IDW
          </div>
        )}
      </div>

      {!dataset && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/20 backdrop-blur-[2px] z-400 p-4 text-center">
          <div className="bg-white p-5 rounded-2xl shadow-xl max-w-sm border border-slate-200">
            <MapPin className="w-8 h-8 text-cyan-600 mx-auto mb-2 opacity-80" />
            <h4 className="text-sm font-bold text-slate-800 mb-1">
              No Water Monitoring Data Loaded
            </h4>
            <p className="text-xs text-slate-500">
              Upload a groundwater CSV dataset in the Researcher Portal to plot stations and generate the IDW pollution surface.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
