"""construction-chronicle: a researched building, written as code in Blender, filmed as it is built.

Modules
  units   cubits, feet, ells -> metres (one `Units` per chronicle, from measurements.json)
  geo     numpy mesh accumulator (chamfered stones, prisms, lathes, cylinders) -> Blender objects
  build   Batch (parts with birth / death / arrival in story time), ashlar walls, beams, scaffolds, ramps
  site    terrain from a heightmap, scatter, simple trees and houses
  crew    posed figures with joint limits, shown as time-lapse exposures
  mat     materials (limestone, cedar, bronze, gold, earth, plaster, cloth, fire, water) with per-part tint
  scene   Cycles setup, quality table, sky and sun, multilayer EXR with a mist pass
  film    Chronicle (reads chronicle.py) and Shot (story clock, camera, per-frame updates)
  finish  the look in numpy: aerial haze from the mist pass, tone map, grade, bloom, grain, captions
  exr     the EXR reader finish uses (pure numpy)
"""
__all__ = ['units', 'geo', 'build', 'site', 'crew', 'mat', 'scene', 'film', 'finish', 'exr', 'util']
