import { useState } from "react";
import { TileLayer } from "react-leaflet";

export default function LocationMapTiles({ layer, onTileError }) {
  const [labelsFailed, setLabelsFailed] = useState(false);
  return (
    <>
      <TileLayer
        url={layer.url}
        maxZoom={19}
        maxNativeZoom={layer.native}
        attribution={layer.attribution}
        eventHandlers={{ tileerror: onTileError }}
      />
      {layer.labels && !labelsFailed && (
        <TileLayer
          url={layer.labels}
          maxZoom={19}
          maxNativeZoom={15}
          opacity={0.9}
          eventHandlers={{ tileerror: () => setLabelsFailed(true) }}
        />
      )}
    </>
  );
}