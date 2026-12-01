import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { auth } from "../src/lib/auth";

const prisma = new PrismaClient();
const need = (key: string) => {
  const v = process.env[key];
  if (!v) throw new Error(`${key} is required.`);
  return v;
};

async function main() {
  const email = need("ADMIN_EMAIL").toLowerCase();
  const password = need("ADMIN_PASSWORD");
  const name = process.env.ADMIN_NAME ?? "Administrator";
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET === "change-me") {
    throw new Error("Set a real BETTER_AUTH_SECRET before bootstrapping.");
  }

  const slug = process.env.DEFAULT_ORG_SLUG ?? "default";
  const org = await prisma.organization.upsert({
    where: { slug },
    update: {},
    create: { slug, name: process.env.DEFAULT_ORG_NAME ?? "My LMS" },
  });

  for (const name of ["Programming", "Business", "Design", "Science", "Languages"]) {
    const catSlug = name.toLowerCase();
    await prisma.category.upsert({
      where: { organizationId_slug: { organizationId: org.id, slug: catSlug } },
      update: {},
      create: { organizationId: org.id, name, slug: catSlug },
    });
  }

  if (!(await prisma.user.findUnique({ where: { email } }))) {
    await auth.api.signUpEmail({ body: { name, email, password } });
  }
  await prisma.user.update({ where: { email }, data: { role: "ADMIN", emailVerified: true } });

  console.log(`Bootstrapped "${org.name}" with administrator ${email}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
