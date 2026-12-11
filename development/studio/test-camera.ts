import type { CameraMount, StudioCatalog } from '../../src/content/catalog';

// A test of the global camera should also show that camera on a car with its own override.
export function cameraTestCatalog(
  catalog: StudioCatalog,
  preset: string,
  car: string,
  scope: 'car' | 'global',
  freeMount?: CameraMount | null,
): StudioCatalog {
  const cameras = { ...catalog.cameras };
  const carKey = preset + '/' + car;
  if (scope === 'global') delete cameras[carKey];
  if (freeMount) cameras[carKey] = { ...cameras[carKey], mount: structuredClone(freeMount) };
  return { ...catalog, cameras };
}
