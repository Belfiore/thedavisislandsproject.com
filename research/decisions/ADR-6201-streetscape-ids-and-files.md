# ADR-6201: Streetscape id block and row-level ids

Date: 2026-12-16. Status: accepted. Author: Hattie the Historian (research bot).

## Original approach

Stable ids exist for catalog records (src-, clm-, bld-, unt- and so on). Street features such as signs, trees and lights had no record type.

## New approach

This branch (research/village-frontage-signage, cut from main at e30146c) takes every new id from 6201 up. Street features are kept as CSV rows, not catalog records, with their own row ids: adj- (wall pairs), sgn- (signs), tre- (trees), lgt- (street lights), clr- (colours and materials), fur- (street surface and furniture). Sources go in research/streetscape/catalog/sources.json so the shared arrays are not edited.

## Reason

These are many small, fast-changing present-day observations. CSV is easier for the 3D build to read and for people to check. Row ids let later batches refer to a sign or tree without renumbering.

## Trade-offs

validate.py does not check these CSVs. Row ids are only unique inside their file prefix. Reversible: rows can be promoted to catalog records later with the same ids.

## Evidence

research/datasets/streetscape/README.md lists every file and column.
