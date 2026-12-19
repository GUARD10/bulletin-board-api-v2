import { existsSync } from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import '../server';
import { origin, register, profile } from '../support';

const upload = vi.hoisted(() => vi.fn<(path: string) => Promise<{ secure_url: string }>>());
vi.mock('cloudinary', () => ({ v2: { config: vi.fn(), uploader: { upload } } }));

let token: string;
beforeAll(async () => { token = (await register(profile())).accessToken; });

function sendPhoto(id?: number) {
  const body = new FormData();
  if (!id) {
    body.set("title", "Bicycle");
    body.set("description", "Very good condition");
    body.set("category", "sale");
    body.set("price", "150");
  }
  body.set("image", new Blob(["photo"], { type: "image/png" }), "photo.png");
  return fetch(origin + "/announcements" + (id ? "/" + id : ""), {
    method: id ? "PATCH" : "POST", headers: { Authorization: "Bearer " + token }, body,
  });
}

it("stores a Cloudinary URL and accepts an image-only edit", async () => {
  const url = "https://res.cloudinary.com/demo/image/upload/";
  upload.mockResolvedValueOnce({ secure_url: url + "1.png" })
    .mockResolvedValueOnce({ secure_url: url + "2.png" });
  const created = await sendPhoto();
  expect(created.status).toBe(201);
  const ad = await created.json();
  expect(ad).toMatchObject({ price: 150, imageUrl: url + "1.png" });
  expect((await sendPhoto(ad.id)).status).toBe(200);
  const saved = await fetch(origin + "/announcements/" + ad.id);
  expect(await saved.json()).toMatchObject({ title: "Bicycle", imageUrl: url + "2.png" });
  for (const [path] of upload.mock.calls) expect(existsSync(path)).toBe(false);
});

it("removes the temporary file when Cloudinary fails", async () => {
  upload.mockRejectedValueOnce(new Error("offline"));
  expect((await sendPhoto()).status).toBe(502);
  expect(existsSync(upload.mock.lastCall![0])).toBe(false);
});
