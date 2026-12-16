# ADR-3203: Method for Village footprints, heights, units and photo references

Date: 2026-12-16. Status: accepted. Author: Hattie the Historian (research bot).

## Original approach

Buildings had an HCPA parcel centroid only (ADR-0007). No outlines, heights, units or per-angle photo references.

## New approach

- Footprints: City of Tampa BuildingFootprint layer (src-3201), one outline per Village parcel, stored as GeoJSON in WGS84. Classed estimate: the capture method is not documented, and for most Village buildings the outline area equals the assessor gross area, which suggests sketch-derived outlines that include canopies. OSM was tried first; the Overpass servers did not respond from the box. Microsoft footprints were not used (the City layer is newer and local).
- Measurements: computed in NAD83 / UTM 17N against the merged E Davis Blvd centerline (src-3203): span along the street, depth, facing edge length, setback.
- Heights: lidar returns inside each outline (shrunk 0.75 m) against local ground from class 2 returns 2-20 m outside all Village outlines. Edge band 0.75-2.25 m inside the outline stands for parapet or eave. Median and 98th percentile for roof and high points. All heights are estimates, about 0.3-0.5 m on flat roofs. The 2007 USGS point cloud (src-3204) is read from its free Entwine copy. Roofs where under 70 percent of returns inside the outline are elevated are not published for 2007 (several roofs are missing or the outline differs). The 2025 point cloud (src-3205) is the same project as the storms DEM.
- Roof form: a heuristic (height spread and single-plane fit), classed interpretation.
- Units: one unt- record per City address point inside a building (src-3202). Frontage per unit is the facade span split at midpoints between address points projected on the street. Classed estimate. Door positions are unknown until photos are read. 216 and 209 are added from business records although the City layer lacks 216 and marks 209 retired.
- Occupancy links: unit_ref is set on an existing occupancy only when the recorded address matches one unit in the same building and the occupancy starts in 2000 or later and is not a recollection. Earlier or ambiguous cases are listed as candidates in datasets/architecture/unit-occupancy-crosswalk.csv, because street numbers may have changed (seven retired numbers exist).
- Street View: the free metadata endpoint only, at five points per building (front near side, front across the boulevard, two obliques 25 m along the street, rear). No imagery requested or stored. Pano ids are assets with rights "Google ToS: research reference only, not for reuse as textures".
- Aerials: only public-domain imagery is downloaded. One 900 px crop of the 1938-39 USDA mosaic (271 KB) is committed. County orthos 2013-2023 are linked only.

## Reason

Free, repeatable, rights-clean sources first. Each value carries its date and class so the 3D work can see what is measured and what is inferred.

## Trade-offs

City outlines may include canopies and are not a survey. Unit frontage is a geometric split, not a measured party wall. The 2007 lidar is patchy over this block.

## Reversibility

Every output is rebuilt by research/tools/architecture/ scripts from the raw downloads listed in their headers. Re-running them must keep the ids already issued (they are deterministic for the same inputs; edit by hand after the PR rather than regenerating).
