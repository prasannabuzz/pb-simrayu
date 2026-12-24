import { Home } from '@/components/home';
import { firstStop } from '@/lib/plans';
import { getDevices, getPlace, getPlaces } from '@/lib/server';
export default async function Page() {
  const slug = firstStop(await getPlaces());
  const [found, devices] = await Promise.all([slug ? getPlace(slug) : null, getDevices().catch(() => [])]);
  return <Home start={found && { slug, plans: found.plans }} devices={devices} />;
}
