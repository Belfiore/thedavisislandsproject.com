"""Warp USGS Historical Topographic Map Collection quads onto one WGS84 grid around Davis Islands.

Inputs are the HTMC GeoTIFFs listed in data/geography/sources.json, downloaded to .local/geo/quads/.
NAD27 maps go to WGS84 through NADCON (us_noaa_conus.tif, PROJ operation "NAD27 to WGS 84 (43)",
stated accuracy 1.5 m). The grid file must be in the rasterio and pyproj data folders; the script
refuses to run without it, so a coarser datum shift is never used silently.

Output: .local/geo/warped/<id>.tif (RGB, EPSG:4326, about 1 m pixels) and a PNG preview.
Nothing here is committed: the derived outlines are (trace_quads.py).
"""
import json, sys, os
from pathlib import Path
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling, calculate_default_transform
from rasterio.transform import from_bounds
import pyproj
from pyproj.transformer import TransformerGroup

ROOT = Path(__file__).resolve().parents[2]
LOCAL = ROOT / '.local' / 'geo'
# The window: the islands, the channels round them and the mainland shore opposite.
W, S, E, N = -82.4700, 27.8990, -82.4350, 27.9460
# About 1 m: 1e-5 degrees of longitude is 0.98 m here, of latitude 1.11 m.
RES = 1.0e-5


def check_datum():
    group = TransformerGroup('EPSG:4267', 'EPSG:4326', area_of_interest=pyproj.aoi.AreaOfInterest(W, S, E, N))
    if not group.best_available:
        sys.exit('The NADCON grid us_noaa_conus.tif is not installed; see scripts/geography/README.md')
    return group.transformers[0].description


def main():
    sources = json.loads((ROOT / 'data' / 'geography' / 'sources.json').read_text())
    op = check_datum()
    out = LOCAL / 'warped'
    out.mkdir(parents=True, exist_ok=True)
    width = int(round((E - W) / RES))
    height = int(round((N - S) / RES))
    dst_transform = from_bounds(W, S, E, N, width, height)
    for src in sources:
        if src.get('kind') != 'usgs-quad':
            continue
        path = LOCAL / 'quads' / src['file']
        if not path.exists():
            print('missing', path)
            continue
        with rasterio.open(path) as d:
            bands = np.zeros((3, height, width), dtype=np.uint8)
            for b in range(3):
                reproject(
                    source=rasterio.band(d, b + 1),
                    destination=bands[b],
                    src_transform=d.transform,
                    src_crs=d.crs,
                    dst_transform=dst_transform,
                    dst_crs='EPSG:4326',
                    resampling=Resampling.nearest,
                )
        target = out / (src['id'] + '.tif')
        with rasterio.open(target, 'w', driver='GTiff', width=width, height=height, count=3, dtype='uint8',
                           crs='EPSG:4326', transform=dst_transform, compress='deflate') as o:
            o.write(bands)
        from PIL import Image
        Image.fromarray(np.moveaxis(bands, 0, -1)).save(out / (src['id'] + '.png'))
        print(src['id'], 'warped with', op)


if __name__ == '__main__':
    main()
