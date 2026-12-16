import { db } from "./db";

let cachedOrgId: string | null = null;

export async function getDefaultOrganization() {
  const slug = process.env.DEFAULT_ORG_SLUG ?? "default";
  const org = await db.organization.findUnique({ where: { slug } });
  if (!org) throw new Error(`Default organization "${slug}" not found. Run: npm run db:seed`);
  cachedOrgId = org.id;
  return org;
}

/** MVP: every user belongs to the default workspace. Future: resolve from invite/subdomain. */
export async function getDefaultOrganizationId(): Promise<string> {
  return cachedOrgId ?? (await getDefaultOrganization()).id;
}

export async function getOrganizationName(orgId: string): Promise<string> {
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { name: true } });
  return org?.name ?? "LMS";
}

export async function getOrganizationTimezone(orgId: string): Promise<string> {
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { timezone: true } });
  return org?.timezone ?? "Asia/Manila";
}
