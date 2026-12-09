import { useApp } from '../state/app';

/** The customer's chosen service area (profile when signed in, device otherwise). */
export function useArea() {
  const { user, guestArea } = useApp();
  const region = user?.region ?? guestArea?.region;
  const district = user?.district ?? guestArea?.district;
  return region && district ? { region, district } : null;
}
