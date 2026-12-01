import { db } from "@/lib/db";

export const profileRepo = {
  get: (id: string) =>
    db.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, image: true, role: true, createdAt: true, profile: { select: { bio: true, phone: true } } },
    }),

  update: (id: string, d: { name: string; bio: string | null; phone: string | null }) =>
    db.$transaction([
      db.user.update({ where: { id }, data: { name: d.name } }),
      db.profile.upsert({
        where: { userId: id },
        update: { bio: d.bio, phone: d.phone },
        create: { userId: id, bio: d.bio, phone: d.phone },
      }),
    ]),

  setImage: (id: string, image: string | null) => db.user.update({ where: { id }, data: { image } }),
};
